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
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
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
    $start.StandardOutputEncoding = [Text.UTF8Encoding]::new($false, $true)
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

function Format-InstagramExpiry($value) {
    if ($null -eq $value) { return 'not reported' }
    if ($value -eq 0) { return 'no expiry timestamp' }
    return [DateTimeOffset]::FromUnixTimeSeconds($value).ToString('yyyy-MM-dd HH:mm:ss') + ' UTC'
}

function Format-InstagramInspection($inspection) {
    if (-not $inspection) { return '' }
    $lines = @(
        "Valid: $($inspection.isValid)   App ID match: $($inspection.appIdMatches)   Type: $($inspection.tokenType)"
        "Business Settings system user ID match: $($inspection.systemUserIdMatches)"
        "Scopes: $($inspection.scopes -join ', ')   Additional scopes: $($inspection.extraScopeCount)"
        "Token expiry: $(Format-InstagramExpiry $inspection.expiresAt)"
        "Data access expiry: $(Format-InstagramExpiry $inspection.dataAccessExpiresAt)"
    )
    if ($inspection.granularScopes) {
        $scopes = $inspection.granularScopes | ForEach-Object { "$($_.scope) = $($_.target)" }
        $lines += "Granular scopes: $($scopes -join '; ')"
    }
    return ($lines -join [Environment]::NewLine)
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public sealed class InstagramCredentialBox : TextBox
{
    public event EventHandler ClipboardUnavailable;

    public InstagramCredentialBox()
    {
        UseSystemPasswordChar = true;
        MaxLength = 0;
    }

    public void PasteFromClipboard()
    {
        string value;
        try
        {
            value = Clipboard.GetText(TextDataFormat.UnicodeText).Trim();
        }
        catch (ExternalException)
        {
            value = String.Empty;
        }
        if (value.Length == 0)
        {
            if (ClipboardUnavailable != null) ClipboardUnavailable(this, EventArgs.Empty);
            return;
        }
        Text = value;
        SelectionStart = TextLength;
    }

    protected override bool ProcessCmdKey(ref Message message, Keys keys)
    {
        if (keys == (Keys.Control | Keys.V) || keys == (Keys.Shift | Keys.Insert))
        {
            PasteFromClipboard();
            return true;
        }
        if (keys == (Keys.Control | Keys.C) || keys == (Keys.Control | Keys.X) ||
            keys == (Keys.Control | Keys.Insert) || keys == (Keys.Shift | Keys.Delete)) return true;
        return base.ProcessCmdKey(ref message, keys);
    }

    protected override void WndProc(ref Message message)
    {
        const int WmCut = 0x0300, WmCopy = 0x0301, WmPaste = 0x0302;
        if (message.Msg == WmPaste) PasteFromClipboard();
        else if (message.Msg != WmCopy && message.Msg != WmCut) base.WndProc(ref message);
    }
}
'@
$form = New-Object Windows.Forms.Form
$form.Text = "FORGE - Instagram / @$Username"
$form.ClientSize = [Drawing.Size]::new(690, 380)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false

$fields = @()
$visibilityButtons = @()
$status = New-Object Windows.Forms.Label
$status.Text = "Meta will verify the token, permissions and account @$Username. Credentials are encrypted before saving locally."
$status.SetBounds(14, 158, 662, 52)
$diagnosticBox = New-Object Windows.Forms.TextBox
$diagnosticBox.Multiline = $true
$diagnosticBox.ReadOnly = $true
$diagnosticBox.ScrollBars = 'Vertical'
$diagnosticBox.TabStop = $false
$diagnosticBox.AccessibleName = 'Sanitized Meta diagnostics'
$diagnosticBox.SetBounds(14, 210, 662, 116)
$index = 0
foreach ($title in @('System User Access Token', 'Meta App Secret (App settings > Basic)')) {
    $top = 16 + 62 * $index
    $label = New-Object Windows.Forms.Label
    $label.Text = $title
    $label.SetBounds(14, $top, 390, 20)
    $field = New-Object InstagramCredentialBox
    $field.AccessibleName = $title
    $field.SetBounds(14, ($top + 22), 427, 24)
    $field.Add_ClipboardUnavailable({
        $status.Text = 'No clipboard text is available. Copy the credential and try again.'
    })
    $paste = New-Object Windows.Forms.Button
    $paste.Text = 'Paste from clipboard'
    $paste.AccessibleName = "Paste $title from clipboard"
    $paste.SetBounds(449, ($top + 19), 145, 30)
    $paste.Tag = $field
    $paste.Add_Click({
        param($sender, $event)
        $sender.Tag.PasteFromClipboard()
        [void]$sender.Tag.Focus()
    })
    $visibility = New-Object Windows.Forms.Button
    $visibility.Text = 'Show'
    $visibility.AccessibleName = "Show or hide $title"
    $visibility.SetBounds(602, ($top + 19), 74, 30)
    $visibility.Tag = $field
    $visibility.Add_Click({
        param($sender, $event)
        $sender.Tag.UseSystemPasswordChar = -not $sender.Tag.UseSystemPasswordChar
        $sender.Text = if ($sender.Tag.UseSystemPasswordChar) { 'Show' } else { 'Hide' }
    })
    $fields += $field
    $visibilityButtons += $visibility
    $form.Controls.AddRange(@($label, $field, $paste, $visibility))
    $index++
}
$tokenLength = New-Object Windows.Forms.Label
$tokenLength.Text = 'Token length: 0 characters'
$tokenLength.SetBounds(449, 16, 227, 20)
$fields[0].Add_TextChanged({
    param($sender, $event)
    $tokenLength.Text = 'Token length: {0} characters' -f $sender.Text.Trim().Length
})
$save = New-Object Windows.Forms.Button
$save.Text = 'Verify and save'
$save.SetBounds(443, 336, 145, 30)
$cancel = New-Object Windows.Forms.Button
$cancel.Text = 'Cancel'
$cancel.DialogResult = 'Cancel'
$cancel.SetBounds(596, 336, 80, 30)
$form.Controls.AddRange(@($tokenLength, $status, $diagnosticBox, $save, $cancel))
$form.AcceptButton = $save
$form.CancelButton = $cancel
$form.ActiveControl = $fields[0]
$form.Add_Shown({ @{ state = 'ready' } | ConvertTo-Json -Compress | Set-Content -LiteralPath $recordPath -Encoding UTF8 })

$save.Add_Click({
    $save.Enabled = $false
    foreach ($button in $visibilityButtons) {
        $button.Tag.UseSystemPasswordChar = $true
        $button.Text = 'Show'
    }
    $status.Text = 'Checking Meta token, identity and read access...'
    $diagnosticBox.Clear()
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
            if ($result.reason) { $detail += " / $($result.reason)" }
            if ($result.graphError) {
                $detail += "`r`nMeta JSON error ($($result.graphError.location)): code $($result.graphError.code), subcode $($result.graphError.subcode)"
            }
            $status.Text = $detail
            $diagnosticBox.Text = Format-InstagramInspection $result.inspection
            @{ state = 'failed'; detail = $detail; graphError = $result.graphError; inspection = $result.inspection } |
                ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $recordPath -Encoding UTF8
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
