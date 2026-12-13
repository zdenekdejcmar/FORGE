param([switch]$PrepareOnly)

$ErrorActionPreference = 'Stop'
$workspace = Split-Path -Parent $PSScriptRoot
$tlsDir = Join-Path $workspace '.tmp/instagram-https'
$key = Join-Path $tlsDir 'localhost-key.pem'
$cert = Join-Path $tlsDir 'localhost-cert.pem'

git -C $workspace check-ignore -q -- .tmp/instagram-https/localhost-key.pem
if ($LASTEXITCODE -ne 0) { throw 'Expected the local TLS private key to be ignored by Git.' }
$null = Get-Command openssl -ErrorAction Stop
if (-not (Test-Path -LiteralPath $tlsDir)) {
    $null = New-Item -ItemType Directory -Path $tlsDir -Force
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    icacls $tlsDir /inheritance:r /grant:r "${identity}:(OI)(CI)F" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not restrict the TLS directory to the current user.' }
}
if ((Get-Item -LiteralPath $tlsDir -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'Expected a regular local TLS directory.'
}
if (-not (Test-Path -LiteralPath $key) -and -not (Test-Path -LiteralPath $cert)) {
    $sslConfig = Join-Path $tlsDir ('openssl-' + [guid]::NewGuid().ToString('N') + '.cnf')
    try {
        @'
[req]
distinguished_name = subject
x509_extensions = localhost
prompt = no
[subject]
CN = localhost
[localhost]
basicConstraints = critical,CA:FALSE
subjectAltName = DNS:localhost
extendedKeyUsage = serverAuth
'@ | Set-Content -LiteralPath $sslConfig -Encoding Ascii
        openssl req -x509 -newkey rsa:2048 -sha256 -days 30 -nodes -config $sslConfig -keyout $key -out $cert
        if ($LASTEXITCODE -ne 0) { throw 'Local certificate generation failed.' }
    } finally {
        [IO.File]::Delete($sslConfig)
    }
}
if (-not (Test-Path -LiteralPath $key) -or -not (Test-Path -LiteralPath $cert)) {
    throw 'The local TLS directory must contain both the certificate and its private key.'
}
@'
const { X509Certificate, createPrivateKey, createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const [certFile, keyFile] = process.argv.slice(2);
const cert = new X509Certificate(readFileSync(certFile));
if (!cert.checkHost('localhost', { subject: 'never' }) || cert.ca || !cert.checkPrivateKey(createPrivateKey(readFileSync(keyFile))) ||
    Date.now() < Date.parse(cert.validFrom) || Date.now() >= Date.parse(cert.validTo)) process.exit(1);
const pin = createHash('sha256').update(cert.publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
console.log('Public certificate SPKI pin: ' + pin);
'@ | node - $cert $key
if ($LASTEXITCODE -ne 0) { throw 'The local certificate is invalid or expired.' }
Write-Output 'Instagram OAuth redirect URI is https://localhost:5174/connected-realms/instagram/callback'
if ($PrepareOnly) { return }

$previousTls = $env:FORGE_INSTAGRAM_TLS_DIR
$previousApi = $env:VITE_API_BASE_URL
try {
    $env:FORGE_INSTAGRAM_TLS_DIR = $tlsDir
    $env:VITE_API_BASE_URL = '/api'
    pnpm --dir (Join-Path $workspace 'apps/web') dev
    if ($LASTEXITCODE -ne 0) { throw 'Local Instagram HTTPS web server failed.' }
} finally {
    $env:FORGE_INSTAGRAM_TLS_DIR = $previousTls
    $env:VITE_API_BASE_URL = $previousApi
}
