[CmdletBinding()]
param(
  [string] $Destination = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'FORGE/Backups')
)

$ErrorActionPreference = 'Stop'

function Confirm-Docker {
  if ($LASTEXITCODE -ne 0) { throw "Docker/PostgreSQL skončil s kódem $LASTEXITCODE." }
}

$stamp = [guid]::NewGuid().ToString('N').Substring(0, 12)
$restoreContainer = "forge-restore-$stamp"
$containerFile = "/tmp/forge-$stamp.dump"
$directory = New-Item -ItemType Directory -Force -Path $Destination
$archive = Join-Path $directory.FullName "forge-$stamp.dump"

docker compose exec -T postgres sh -c 'umask 077; pg_dump -U forge -d forge -Fc -f "$1"' forge $containerFile
Confirm-Docker
try {
  docker cp "forge-postgres:${containerFile}" $archive
  Confirm-Docker
} finally {
  docker compose exec -T postgres rm -- $containerFile
  Confirm-Docker
}

docker run -d --network none --name $restoreContainer -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine | Out-Null
Confirm-Docker
try {
  $ready = $false
  for ($attempt = 0; $attempt -lt 20; $attempt++) {
    docker exec $restoreContainer pg_isready -h 127.0.0.1 -U postgres *> $null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (!$ready) { throw 'Izolovaná databáze se nepodařila spustit.' }

  docker cp $archive "${restoreContainer}:/tmp/restore.dump"
  Confirm-Docker
  docker exec $restoreContainer createdb -U postgres forge_verify
  Confirm-Docker
  docker exec $restoreContainer pg_restore -U postgres -d forge_verify --no-owner --no-acl --exit-on-error --single-transaction /tmp/restore.dump
  Confirm-Docker
  $core = docker exec $restoreContainer psql -X -U postgres -d forge_verify -At -c "select to_regclass('public.users') is not null and to_regclass('public.xp_transactions') is not null;"
  Confirm-Docker
  if ($core -ne 't') { throw 'V obnovené databázi chybí základní schéma FORGE.' }
} finally {
  docker rm -f -v $restoreContainer | Out-Null
  Confirm-Docker
}

Get-FileHash -LiteralPath $archive | Format-List Algorithm, Hash, Path
