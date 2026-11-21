[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)][string]$ReleaseDirectory,
    [Parameter(Mandatory = $true)][ValidatePattern('^[a-f0-9]{64}$')][string]$ExpectedManifestSha256,
    [Parameter(Mandatory = $true)][ValidateSet('staging','production')][string]$Environment,
    [Parameter(Mandatory = $true)][string]$RuntimeEnvFile,
    [Parameter(Mandatory = $true)][string]$MigrationEnvFile,
    [Parameter(Mandatory = $true)][string]$BackupConfig,
    [Parameter(Mandatory = $true)][string]$HealthOrigin,
    [Parameter(Mandatory = $true)][string]$StateDirectory,
    [Parameter(Mandatory = $true)][switch]$SchemaCompatibilityReviewed,
    [string]$ServiceName = 'DPUPKP-Archive',
    [string]$NodePath = 'C:\Program Files\nodejs\node.exe',
    [string]$NssmPath = 'C:\Tools\nssm\win64\nssm.exe'
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($ServiceName -notmatch '^DPUPKP-[A-Za-z0-9-]+$') { throw 'Gunakan layanan DPUPKP yang benar.' }
if ($Environment -eq 'staging' -and $ServiceName -eq 'DPUPKP-Archive') { throw 'Staging harus memakai layanan terpisah.' }
if (-not $SchemaCompatibilityReviewed) { throw 'Tinjau kompatibilitas skema dan checklist rollback dahulu.' }
foreach ($path in @($ReleaseDirectory,$RuntimeEnvFile,$MigrationEnvFile,$BackupConfig,$StateDirectory,$NodePath,$NssmPath)) {
    if ($path -notmatch '^[A-Za-z]:[\\/]' -or $path -match '["\r\n]') { throw 'Gunakan path lokal absolut yang valid.' }
}
$releaseRoot = [IO.Path]::GetFullPath($ReleaseDirectory).TrimEnd('\')
foreach ($path in @($RuntimeEnvFile,$MigrationEnvFile,$BackupConfig,$StateDirectory)) {
    $fullPath = [IO.Path]::GetFullPath($path)
    if ($fullPath -eq $releaseRoot -or $fullPath.StartsWith($releaseRoot + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Config/state harus berada di luar paket immutable.' }
}
$trustedScripts = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\scripts'))
$tools = Join-Path $trustedScripts 'release-tools.mjs'
if (-not $PSCmdlet.ShouldProcess($ServiceName, 'Verifikasi rilis/target DB, stop, backup wajib, migrasi, alih paket, smoke; rollback kode bila gagal')) { return }
foreach ($path in @($ReleaseDirectory,$RuntimeEnvFile,$MigrationEnvFile,$BackupConfig,$NodePath,$NssmPath)) {
    if (-not (Test-Path -LiteralPath $path)) { throw 'Prasyarat rilis belum lengkap.' }
}
function Run-Node([string[]]$Arguments) {
    $output = & $NodePath @Arguments
    if ($LASTEXITCODE -ne 0) { throw 'Pemeriksaan/perintah rilis gagal.' }
    return $output
}
$verifyArgs = @($tools,'verify',$ReleaseDirectory,'--expected',$ExpectedManifestSha256)
if ($Environment -eq 'staging') { $verifyArgs += '--allow-development' }
$null = Run-Node $verifyArgs
$null = Run-Node @((Join-Path $trustedScripts 'release-preflight.mjs'),$RuntimeEnvFile,$MigrationEnvFile,$BackupConfig,$Environment,$HealthOrigin)
$parameters = "HKLM:\SYSTEM\CurrentControlSet\Services\$ServiceName\Parameters"
$old = Get-ItemProperty -LiteralPath $parameters
if ([IO.Path]::GetFullPath($old.Application) -ne [IO.Path]::GetFullPath($NodePath)) { throw 'Node layanan berbeda dari runtime yang diverifikasi.' }
$oldDirectory = [string]$old.AppDirectory
$oldArguments = [string]$old.AppParameters
$oldEnvironment = @($old.AppEnvironmentExtra)
$backup = Get-Content -LiteralPath $BackupConfig -Raw | ConvertFrom-Json
$upload = @($oldEnvironment | Where-Object { $_ -like 'UPLOAD_DIR=*' })
if ($upload.Count -ne 1 -or [IO.Path]::GetFullPath($upload[0].Substring(11)) -ne [IO.Path]::GetFullPath($backup.UPLOAD_DIR)) { throw 'UPLOAD_DIR layanan tidak cocok dengan backup.' }
New-Item -ItemType Directory -Path $StateDirectory -Force | Out-Null
$stamp = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N')
$receiptPath = Join-Path $StateDirectory ("backup-$stamp.json")
$deploymentPath = Join-Path $StateDirectory ("release-$stamp.json")
$manifest = Get-Content -LiteralPath (Join-Path $ReleaseDirectory 'release.json') -Raw | ConvertFrom-Json
$record = @{ at = (Get-Date).ToUniversalTime().ToString('o'); service = $ServiceName; environment = $Environment;
    previous = $oldDirectory; next = $ReleaseDirectory; manifestSha256 = $ExpectedManifestSha256; result = 'started' }
$stopped = $false
$lockPath = Join-Path $StateDirectory 'deployment.lock'
$lock = [IO.File]::Open($lockPath,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try {
    Stop-Service -Name $ServiceName; $stopped = $true
    $null = Run-Node @((Join-Path $ReleaseDirectory 'ops\scripts\run-scheduled-backup.mjs'),$BackupConfig,'--receipt',$receiptPath)
    $snapshot = (Get-Content -LiteralPath $receiptPath -Raw | ConvertFrom-Json).snapshot
    $record.backupSnapshot = $snapshot
    $env:PG_BIN = $backup.PG_BIN
    $null = Run-Node @((Join-Path $ReleaseDirectory 'ops\scripts\archive-backup.mjs'),'verify',$snapshot)
    $null = Run-Node @("--env-file=$MigrationEnvFile",(Join-Path $ReleaseDirectory 'ops\scripts\migrate-db.mjs'))
    # An immutable package is read-only to the service; only Next's cache is writable.
    $account = New-Object Security.Principal.NTAccount("NT SERVICE\$ServiceName")
    $sid = $account.Translate([Security.Principal.SecurityIdentifier])
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true,$false)
    foreach ($identity in @('S-1-5-18','S-1-5-32-544')) {
        $who = New-Object Security.Principal.SecurityIdentifier($identity)
        $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($who,'FullControl','ContainerInherit, ObjectInherit','None','Allow')))
    }
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid,'ReadAndExecute','ContainerInherit, ObjectInherit','None','Allow')))
    Set-Acl -LiteralPath $ReleaseDirectory -AclObject $acl
    $cache = Join-Path $ReleaseDirectory '.next\cache'; New-Item -ItemType Directory -Path $cache -Force | Out-Null
    $cacheAcl = Get-Acl -LiteralPath $cache
    $cacheAcl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid,'Modify','ContainerInherit, ObjectInherit','None','Allow')))
    Set-Acl -LiteralPath $cache -AclObject $cacheAcl
    $envAcl = Get-Acl -LiteralPath $RuntimeEnvFile
    $envAcl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($sid,'Read','None','None','Allow')))
    Set-Acl -LiteralPath $RuntimeEnvFile -AclObject $envAcl
    New-ItemProperty -LiteralPath $parameters -Name AppDirectory -PropertyType ExpandString -Value $ReleaseDirectory -Force | Out-Null
    New-ItemProperty -LiteralPath $parameters -Name AppParameters -PropertyType ExpandString -Value ('--env-file="{0}" "{1}"' -f $RuntimeEnvFile,(Join-Path $ReleaseDirectory 'server.js')) -Force | Out-Null
    $environmentValues = @($oldEnvironment | Where-Object { $_ -notlike 'RELEASE_ID=*' -and $_ -notlike 'NEXT_TELEMETRY_DISABLED=*' }) + @("RELEASE_ID=$($manifest.revision)",'NEXT_TELEMETRY_DISABLED=1')
    New-ItemProperty -LiteralPath $parameters -Name AppEnvironmentExtra -PropertyType MultiString -Value $environmentValues -Force | Out-Null
    Start-Service -Name $ServiceName
    $passed = $false
    for ($attempt=0; $attempt -lt 12; $attempt++) {
        try { $null = Run-Node @($tools,'smoke',$HealthOrigin); $passed=$true; break } catch { Start-Sleep -Seconds 5 }
    }
    if (-not $passed) { throw 'Smoke test pascadeploy gagal.' }
    $record.result = 'succeeded'
} catch {
    $record.result = 'failed'
    $deploymentError = $_
    if ($stopped) {
      try {
        Stop-Service -Name $ServiceName -ErrorAction SilentlyContinue
        New-ItemProperty -LiteralPath $parameters -Name AppDirectory -PropertyType ExpandString -Value $oldDirectory -Force | Out-Null
        New-ItemProperty -LiteralPath $parameters -Name AppParameters -PropertyType ExpandString -Value $oldArguments -Force | Out-Null
        New-ItemProperty -LiteralPath $parameters -Name AppEnvironmentExtra -PropertyType MultiString -Value $oldEnvironment -Force | Out-Null
        Start-Service -Name $ServiceName
        $record.result = 'failed_code_rollback_requested'
      } catch { $record.result = 'failed_rollback_failed' }
    }
    throw $deploymentError
} finally {
    try { [IO.File]::WriteAllText($deploymentPath,($record | ConvertTo-Json -Depth 6),(New-Object Text.UTF8Encoding($false))) }
    finally { $lock.Dispose(); Remove-Item -LiteralPath $lockPath -Force }
}
