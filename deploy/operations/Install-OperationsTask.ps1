[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)][ValidateSet('Retention','Monitor')][string]$Kind,
    [Parameter(Mandatory = $true)][string]$ConfigPath,
    [string]$EnvFile,
    [string]$NodePath = 'C:\Program Files\nodejs\node.exe',
    [string]$ExportXmlPath
)
$ErrorActionPreference = 'Stop'
$taskName = "DPUPKP-$Kind"
$scriptName = if ($Kind -eq 'Retention') { 'run-retention.mjs' } else { 'monitor-host.mjs' }
$scriptPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\..\scripts\$scriptName"))
foreach ($path in @($ConfigPath, $NodePath, $scriptPath)) {
    if (-not [IO.Path]::IsPathRooted($path) -or -not (Test-Path -LiteralPath $path -PathType Leaf) -or $path -match '["\r\n]') { throw 'Path harus absolut, tersedia dan valid.' }
}
if ($Kind -eq 'Retention' -and (-not $EnvFile -or -not (Test-Path -LiteralPath $EnvFile -PathType Leaf) -or -not [IO.Path]::IsPathRooted($EnvFile) -or $EnvFile -match '["\r\n]')) { throw 'Isi EnvFile untuk akun PostgreSQL pemeliharaan.' }
$arguments = if ($Kind -eq 'Retention') { '--env-file="{0}" "{1}" "{2}"' -f $EnvFile, $scriptPath, $ConfigPath } else { '"{0}" "{1}"' -f $scriptPath, $ConfigPath }
$repetition = if ($Kind -eq 'Monitor') { '<Repetition><Interval>PT5M</Interval><Duration>P1D</Duration></Repetition>' } else { '' }
$at = if ($Kind -eq 'Monitor') { '00:00:00' } else { '03:30:00' }
$boundary = (Get-Date -Format 'yyyy-MM-dd') + 'T' + $at
$escape = { param($value) [Security.SecurityElement]::Escape($value) }
$xml = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>DPUPKP $Kind</Description></RegistrationInfo>
  <Triggers><CalendarTrigger>$repetition<StartBoundary>$boundary</StartBoundary><Enabled>true</Enabled><ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay></CalendarTrigger></Triggers>
  <Principals><Principal id="Operator"><LogonType>Password</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><StartWhenAvailable>true</StartWhenAvailable><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><ExecutionTimeLimit>PT1H</ExecutionTimeLimit><RestartOnFailure><Interval>PT15M</Interval><Count>3</Count></RestartOnFailure></Settings>
  <Actions Context="Operator"><Exec><Command>$(& $escape $NodePath)</Command><Arguments>$(& $escape $arguments)</Arguments><WorkingDirectory>$(& $escape (Split-Path -Parent $scriptPath))</WorkingDirectory></Exec></Actions>
</Task>
"@
$null = [xml]$xml
if ($ExportXmlPath) {
    if ($PSCmdlet.ShouldProcess($ExportXmlPath, 'Export XML tanpa memasang task')) {
        if (Test-Path -LiteralPath $ExportXmlPath) { throw 'File ekspor sudah ada.' }
        [IO.File]::WriteAllText([IO.Path]::GetFullPath($ExportXmlPath), $xml, [Text.Encoding]::Unicode)
    }
    return
}
if (-not $PSCmdlet.ShouldProcess($taskName, 'Pasang task operasi Windows')) { return }
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) { throw 'Task sudah ada; pemasang tidak menimpanya.' }
$credential = Get-Credential -Message 'Akun layanan operasi berizin minimum (akses file konfigurasi/arsip yang sesuai)'
Register-ScheduledTask -TaskName $taskName -Xml $xml -User $credential.UserName -Password $credential.GetNetworkCredential().Password | Out-Null
