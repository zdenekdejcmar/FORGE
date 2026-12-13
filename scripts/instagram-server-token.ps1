param(
    [Parameter(Mandatory)][string]$AppId,
    [Parameter(Mandatory)][string]$SystemUserId,
    [Parameter(Mandatory)][string]$AccountId,
    [Parameter(Mandatory)][string]$Username
)

$ErrorActionPreference = 'Stop'
if ($AppId -cnotmatch '^\d+$' -or $SystemUserId -cnotmatch '^\d+$' -or $AccountId -cnotmatch '^\d+$' -or
    $Username -cnotmatch '^[A-Za-z0-9._]{1,30}$') { throw 'Enter numeric Meta IDs and an Instagram username without @.' }
$workspace = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $workspace 'apps/api/.env'
$rootEnvPath = Join-Path $workspace '.env'
$recordPath = Join-Path $workspace '.tmp/instagram-server-token-status.json'
$setting = 'FORGE_INSTAGRAM_SERVER_CREDENTIALS'
$node = (Get-Command node.exe -CommandType Application).Source
$tracked = git -C $workspace ls-files -- apps/api/.env
if ($LASTEXITCODE -ne 0 -or $tracked) { throw 'Expected an untracked apps/api/.env.' }
foreach ($path in @('apps/api/.env', 'apps/api/.env.instagram-probe', '.tmp/instagram-server-token-status.json')) {
    git -C $workspace check-ignore -q -- $path
    if ($LASTEXITCODE -ne 0) { throw 'Expected local Instagram files to be ignored by Git.' }
}
if ($env:FORGE_SKIP_ENV_FILES -eq '1' -or (Test-Path "Env:$setting")) { throw 'A process setting overrides the local Instagram configuration.' }

function Read-LocalEnv($path) {
    $file = Get-Item -LiteralPath $path -Force
    if ($file.PSIsContainer -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Expected a regular local environment file.'
    }
    return [Text.UTF8Encoding]::new($false, $true).GetString([IO.File]::ReadAllBytes($path))
}
function Save-InstagramToken([string]$sealed, [string]$original, [string]$rootHash) {
    if ($sealed -cnotmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') { throw 'Invalid encrypted credential.' }
    if ((Read-LocalEnv $envPath) -cne $original -or (Get-FileHash -LiteralPath $rootEnvPath).Hash -cne $rootHash) {
        throw 'Environment changed during verification.'
    }
    $newline = if ($original.Contains("`r`n")) { "`r`n" } else { "`n" }
    $pattern = @'
(?m)^([\uFEFF \t]*)(?:export[ \t]+)?(?<key>[\w.-]+)(?:[ \t]*=[ \t]*|:[ \t]+)(?:'(?:\\'|[^'])*'|"(?:\\"|[^"])*"|`(?:\\`|[^`])*`|[^#\r\n]*)[ \t]*(?:#[^\r\n]*)?(?=\r?$)
'@
    $found = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    $content = [regex]::Replace($original, $pattern, [System.Text.RegularExpressions.MatchEvaluator]{
        param($match)
        if ($match.Groups['key'].Value -cne $setting) { return $match.Value }
        [void]$found.Add($setting)
        return $match.Groups[1].Value + "$setting=$sealed"
    })
    if (-not $found.Contains($setting)) {
        if ($content -and -not $content.EndsWith("`n")) { $content += $newline }
        $content += "$setting=$sealed" + $newline
    }
    $utf8 = [Text.UTF8Encoding]::new($false)
    $tempPath = Join-Path (Split-Path -Parent $envPath) ('.env.instagram-' + [guid]::NewGuid().ToString('N'))
    try {
        [IO.File]::WriteAllText($tempPath, $content, $utf8)
        [IO.File]::Replace($tempPath, $envPath, [NullString]::Value)
    } finally { [IO.File]::Delete($tempPath) }
}

function Invoke-InstagramInspection([string]$payload) {
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $node
    $start.Arguments = '--import tsx scripts/instagram-server-token.mts'
    $start.WorkingDirectory = $workspace
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $process = [Diagnostics.Process]::Start($start)
    try {
        $output = $process.StandardOutput.ReadToEndAsync()
        $ignoredError = $process.StandardError.ReadToEndAsync()
        $process.StandardInput.Write($payload)
        $process.StandardInput.Close()
        if (-not $process.WaitForExit(55000)) {
            $process.Kill()
            throw 'Meta verification timed out.'
        }
        return ($output.GetAwaiter().GetResult() | ConvertFrom-Json)
    } finally { $process.Dispose() }
}

Add-Type -AssemblyName System.Windows.Forms
$form = New-Object Windows.Forms.Form
$form.Text = "FORGE - Instagram / @$Username"
$form.ClientSize = [Drawing.Size]::new(635, 225)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false

$fields = @()
$index = 0
foreach ($title in @('System User Access Token', 'Meta App Secret (App settings > Basic)')) {
    $label = New-Object Windows.Forms.Label
    $label.Text = $title
    $label.SetBounds(14, (16 + 54 * $index), 607, 20)
    $field = New-Object Windows.Forms.TextBox
    $field.UseSystemPasswordChar = $true
    $field.ShortcutsEnabled = $false
    $field.Add_KeyDown({
        param($sender, $event)
        if (($event.Control -and $event.KeyCode -eq 'V') -or ($event.Shift -and $event.KeyCode -eq 'Insert')) {
            $event.SuppressKeyPress = $true
            $sender.Paste()
        }
    })
    $field.SetBounds(14, (38 + 54 * $index), 607, 24)
    $fields += $field
    $form.Controls.AddRange(@($label, $field))
    $index++
}
$status = New-Object Windows.Forms.Label
$status.Text = "Meta will verify the token, permissions and account @$Username. Credentials are encrypted before saving locally."
$status.SetBounds(14, 123, 607, 49)
$save = New-Object Windows.Forms.Button
$save.Text = 'Verify and save'
$save.SetBounds(377, 180, 145, 30)
$cancel = New-Object Windows.Forms.Button
$cancel.Text = 'Cancel'
$cancel.DialogResult = 'Cancel'
$cancel.SetBounds(533, 180, 88, 30)
$form.Controls.AddRange(@($status, $save, $cancel))
$form.AcceptButton = $save
$form.CancelButton = $cancel
$form.ActiveControl = $fields[0]
$form.Add_Shown({ @{ state = 'ready' } | ConvertTo-Json -Compress | Set-Content -LiteralPath $recordPath -Encoding UTF8 })

$save.Add_Click({
    $save.Enabled = $false
    $status.Text = 'Checking Meta token, identity and read access...'
    $status.Refresh()
    try {
        $original = Read-LocalEnv $envPath
        $rootHash = (Get-FileHash -LiteralPath $rootEnvPath).Hash
        $payload = @{ access = $fields[0].Text.Trim(); appSecret = $fields[1].Text.Trim();
            appId = $AppId; systemUserId = $SystemUserId; accountId = $AccountId; username = $Username } | ConvertTo-Json -Compress
        $result = Invoke-InstagramInspection $payload
        if ($result.error) {
            $detail = "$($result.stage): $($result.error)"
            if ($result.http) { $detail += " (HTTP $($result.http))" }
            if ($result.graphError) { $detail += " Meta error $($result.graphError)" }
            $status.Text = "$detail. Settings were not saved."
            @{ state = 'failed'; detail = $detail } | ConvertTo-Json -Compress | Set-Content -LiteralPath $recordPath -Encoding UTF8
            return
        }
        if ($result.report.accountId -cne $AccountId -or $result.report.username -ine "@$Username") { throw 'Instagram account mismatch.' }
        Save-InstagramToken $result.sealed $original $rootHash
        @{ state = 'saved'; verification = $result.report } | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $recordPath -Encoding UTF8
        $form.DialogResult = 'OK'
    } catch {
        $status.Text = 'Verification or local save did not complete. Check the configuration and try again.'
        @{ state = 'failed'; detail = 'Local verification or save failed.' } | ConvertTo-Json -Compress | Set-Content -LiteralPath $recordPath -Encoding UTF8
    } finally {
        $payload = $null
        $result = $null
        $original = $null
        $save.Enabled = $true
    }
})

try { [void]$form.ShowDialog() }
finally { foreach ($field in $fields) { $field.Clear() }; $form.Dispose() }
