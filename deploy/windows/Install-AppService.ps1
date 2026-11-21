[CmdletBinding(SupportsShouldProcess = $true)]
param([Parameter(Mandatory = $true)][string]$ConfigPath)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$serviceName = [string]$config.ServiceName
if ($serviceName -notmatch '^[A-Za-z][A-Za-z0-9-]{2,63}$') { throw 'ServiceName tidak valid.' }
if ([int]$config.Port -lt 1024 -or [int]$config.Port -gt 65535) { throw 'Port harus 1024-65535.' }
foreach ($key in @('NssmPath', 'NodePath', 'AppDirectory', 'EnvFile', 'UploadDirectory', 'LogDirectory')) {
    $path = [string]$config.$key
    if ($path -notmatch '^[A-Za-z]:[\\/]' -or $path -match '["\r\n]') { throw "$key harus path lokal absolut." }
    $config.$key = [IO.Path]::GetFullPath($path).TrimEnd('\', '/')
    if ($config.$key.Length -le 3) { throw "$key harus menunjuk file atau folder khusus." }
}
$app = $config.AppDirectory
foreach ($key in @('EnvFile', 'UploadDirectory', 'LogDirectory')) {
    if ($config.$key -eq $app -or $config.$key.StartsWith($app + '\', [StringComparison]::OrdinalIgnoreCase)) {
        throw "$key harus di luar paket aplikasi."
    }
}
foreach ($writeDir in @($config.UploadDirectory, $config.LogDirectory)) {
    foreach ($protected in @($app, $config.EnvFile, $config.NodePath, $config.NssmPath)) {
        if ($protected -eq $writeDir -or $protected.StartsWith($writeDir + '\', [StringComparison]::OrdinalIgnoreCase)) {
            throw 'Folder tulis tidak boleh mencakup aplikasi, runtime secret, Node atau NSSM.'
        }
    }
}
if ($config.UploadDirectory -eq $config.LogDirectory -or $config.UploadDirectory.StartsWith($config.LogDirectory + '\', [StringComparison]::OrdinalIgnoreCase) -or $config.LogDirectory.StartsWith($config.UploadDirectory + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Folder upload dan log harus terpisah.'
}
foreach ($path in @($config.NssmPath, $config.NodePath, $config.EnvFile, (Join-Path $app 'server.js'), (Join-Path $app 'session-secret.cjs'))) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "File belum tersedia: $path" }
}
if (Get-Service -Name $serviceName -ErrorAction SilentlyContinue) {
    throw 'Layanan sudah ada. Gunakan runbook update paket; pemasang tidak menimpa layanan.'
}
$nodeVersion = & $config.NodePath --version
if ($LASTEXITCODE -ne 0 -or $nodeVersion -notmatch '^v22\.') { throw 'Paket ini memerlukan Node.js 22.' }

# --env-file keeps passwords out of service command lines and the NSSM registry.
# Startup wrapper already validates SESSION_SECRET before opening a listener.
$arguments = '--env-file="{0}" "{1}"' -f $config.EnvFile, (Join-Path $app 'server.js')
if (-not $PSCmdlet.ShouldProcess($serviceName, 'Pasang NSSM sebagai LocalService, ACL service SID, restart dan autostart')) { return }
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Jalankan PowerShell sebagai administrator.' }

function Invoke-Native([string]$Executable, [string[]]$ArgumentList) {
    & $Executable @ArgumentList | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Operasi gagal: $Executable (exit $LASTEXITCODE)." }
}
function Set-PrivateAcl([string]$Path, [Security.Principal.SecurityIdentifier]$ServiceSid, [bool]$Directory, [Security.AccessControl.FileSystemRights]$Rights) {
    if ($Directory) { $acl = New-Object Security.AccessControl.DirectorySecurity }
    else { $acl = New-Object Security.AccessControl.FileSecurity }
    $acl.SetAccessRuleProtection($true, $false)
    $inherit = [Security.AccessControl.InheritanceFlags]::None
    if ($Directory) { $inherit = [Security.AccessControl.InheritanceFlags]'ContainerInherit, ObjectInherit' }
    foreach ($sid in @('S-1-5-18', 'S-1-5-32-544')) {
        $identity = New-Object Security.Principal.SecurityIdentifier($sid)
        $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($identity, 'FullControl', $inherit, 'None', 'Allow')))
    }
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($ServiceSid, $Rights, $inherit, 'None', 'Allow')))
    Set-Acl -LiteralPath $Path -AclObject $acl
}

$nssm = $config.NssmPath
$created = $false
try {
    Invoke-Native $nssm @('install', $serviceName, $config.NodePath)
    $created = $true
    Invoke-Native $nssm @('set', $serviceName, 'Start', 'SERVICE_DEMAND_START')
    Invoke-Native $nssm @('set', $serviceName, 'ObjectName', 'NT AUTHORITY\LocalService')
    Invoke-Native sc.exe @('sidtype', $serviceName, 'unrestricted')
    $account = New-Object Security.Principal.NTAccount("NT SERVICE\$serviceName")
    $sid = $account.Translate([Security.Principal.SecurityIdentifier])
    $cache = Join-Path $app '.next\cache'
    foreach ($dir in @($config.UploadDirectory, $config.LogDirectory, $cache)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        if ($dir -eq $cache) { Set-PrivateAcl $dir $sid $true 'Modify' }
        else {
            # Preserve the separate backup account's access to existing uploads.
            $dataAcl = Get-Acl -LiteralPath $dir
            $dataAcl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid, 'Modify', 'ContainerInherit, ObjectInherit', 'None', 'Allow')))
            Set-Acl -LiteralPath $dir -AclObject $dataAcl
        }
    }
    # Package is read/execute only; the cache has a separate protected ACL.
    Set-PrivateAcl $app $sid $true 'ReadAndExecute'
    Set-PrivateAcl $config.EnvFile $sid $false 'Read'
    Invoke-Native $nssm @('set', $serviceName, 'AppDirectory', $app)
    # Preserve embedded quotes in paths with spaces on Windows PowerShell 5.1.
    # These documented NSSM values contain paths/settings, never runtime secrets.
    $parametersKey = "HKLM:\SYSTEM\CurrentControlSet\Services\$serviceName\Parameters"
    New-ItemProperty -LiteralPath $parametersKey -Name AppParameters -PropertyType ExpandString -Value $arguments -Force | Out-Null
    $environment = @('NODE_ENV=production', 'NEXT_TELEMETRY_DISABLED=1', 'HOSTNAME=127.0.0.1', "PORT=$($config.Port)", "UPLOAD_DIR=$($config.UploadDirectory)", "LOG_DIR=$($config.LogDirectory)")
    New-ItemProperty -LiteralPath $parametersKey -Name AppEnvironmentExtra -PropertyType MultiString -Value $environment -Force | Out-Null
    Invoke-Native $nssm @('set', $serviceName, 'AppStdout', (Join-Path $config.LogDirectory 'stdout.log'))
    Invoke-Native $nssm @('set', $serviceName, 'AppStderr', (Join-Path $config.LogDirectory 'stderr.log'))
    Invoke-Native $nssm @('set', $serviceName, 'AppRotateFiles', '1')
    Invoke-Native $nssm @('set', $serviceName, 'AppRotateOnline', '1')
    Invoke-Native $nssm @('set', $serviceName, 'AppRotateBytes', '10485760')
    Invoke-Native $nssm @('set', $serviceName, 'AppExit', 'Default', 'Restart')
    Invoke-Native $nssm @('set', $serviceName, 'AppRestartDelay', '5000')
    Invoke-Native $nssm @('set', $serviceName, 'AppThrottle', '1500')
    Invoke-Native sc.exe @('failure', $serviceName, 'reset=', '86400', 'actions=', 'restart/5000/restart/15000/restart/60000')
    Invoke-Native sc.exe @('failureflag', $serviceName, '1')
    Invoke-Native $nssm @('set', $serviceName, 'Start', 'SERVICE_DELAYED_AUTO_START')
    Start-Service -Name $serviceName
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:$($config.Port)/api/health" -TimeoutSec 5
            if ($health.status -eq 'ok') { $ready = $true; break }
        } catch { Start-Sleep -Seconds 1 }
    }
    if (-not $ready) { throw 'Health app + DB belum lulus. Periksa log dan runtime.env, lalu mulai ulang layanan.' }
    Write-Output "Layanan $serviceName aktif di loopback dan health app + DB lulus."
} catch {
    # Leave a failed installation stopped and manual until the operator repairs it.
    if ($created) {
        Stop-Service -Name $serviceName -ErrorAction SilentlyContinue
        & $nssm set $serviceName Start SERVICE_DEMAND_START | Out-Null
    }
    throw
}
