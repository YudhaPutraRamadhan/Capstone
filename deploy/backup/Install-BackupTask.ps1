[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [string] $ConfigPath,
    [ValidatePattern('^([01][0-9]|2[0-3]):[0-5][0-9]$')]
    [string] $At = '02:00',
    [string] $TaskName = 'DPUPKP-Archive-Backup',
    [PSCredential] $Credential,
    [string] $ExportXmlPath
)

$ErrorActionPreference = 'Stop'
$configPathResolved = (Resolve-Path -LiteralPath $ConfigPath).Path
$config = Get-Content -LiteralPath $configPathResolved -Raw | ConvertFrom-Json
$runner = Join-Path $config.PROJECT_ROOT 'scripts\run-scheduled-backup.mjs'
if (!(Test-Path -LiteralPath $config.NODE_PATH -PathType Leaf)) {
    throw 'NODE_PATH tidak ditemukan.'
}
if (!(Test-Path -LiteralPath $runner -PathType Leaf)) {
    throw 'Runner backup tidak ditemukan pada PROJECT_ROOT.'
}

if (!$ExportXmlPath -and !$WhatIfPreference) {
    $description = & $config.NODE_PATH $runner --describe $configPathResolved
    if ($LASTEXITCODE) { throw 'Konfigurasi atau direktori backup belum siap.' }
    $paths = $description | ConvertFrom-Json
    if ($paths.BACKUP_DIR.StartsWith('\\')) {
        $nasHost = ($paths.BACKUP_DIR -split '\\')[2]
        if ($nasHost -in @('localhost', '127.0.0.1', $env:COMPUTERNAME)) {
            throw 'Gunakan NAS pada host berbeda atau disk fisik terpisah.'
        }
    } else {
        $backupDrive = [IO.Path]::GetPathRoot($paths.BACKUP_DIR).Substring(0, 1)
        $backupDisk = Get-Partition -DriveLetter $backupDrive | Get-Disk
        foreach ($source in @($paths.PROJECT_ROOT, $paths.UPLOAD_DIR, $paths.DATABASE_VOLUME_PATH)) {
            $sourceDrive = [IO.Path]::GetPathRoot($source).Substring(0, 1)
            $sourceDisk = Get-Partition -DriveLetter $sourceDrive | Get-Disk
            if ($sourceDisk.Number -eq $backupDisk.Number) {
                throw 'BACKUP_DIR harus berada pada disk fisik berbeda dari aplikasi dan data.'
            }
        }
    }
    & $config.NODE_PATH $runner --initialize $configPathResolved
    if ($LASTEXITCODE) { throw 'Identitas tujuan backup gagal dibuat.' }
    if (!$Credential) {
        $Credential = Get-Credential -Message 'Akun Windows untuk backup, termasuk akses tulis NAS/disk dan baca konfigurasi libpq'
    }
    if (!$Credential) { throw 'Kredensial akun tugas belum diisi.' }
}

$scheduler = New-Object -ComObject 'Schedule.Service'
$scheduler.Connect()
$definition = $scheduler.NewTask(0)
$definition.RegistrationInfo.Description = 'Backup PostgreSQL dan lampiran DPUPKP; retensi 7 harian, 4 mingguan, 12 bulanan.'
$definition.Principal.UserId = if ($Credential) { $Credential.UserName } else {
    [Security.Principal.WindowsIdentity]::GetCurrent().Name
}
$definition.Principal.LogonType = 1 # TASK_LOGON_PASSWORD, runs while the user is logged off.
$definition.Principal.RunLevel = 0 # Least privilege.
$definition.Settings.Enabled = $true
$definition.Settings.StartWhenAvailable = $true
$definition.Settings.DisallowStartIfOnBatteries = $false
$definition.Settings.StopIfGoingOnBatteries = $false
$definition.Settings.MultipleInstances = 2 # TASK_INSTANCES_IGNORE_NEW.
$definition.Settings.ExecutionTimeLimit = 'PT12H'
$definition.Settings.RestartInterval = 'PT15M'
$definition.Settings.RestartCount = 3
$trigger = $definition.Triggers.Create(2) # TASK_TRIGGER_DAILY.
$start = [DateTime]::Today.Add([TimeSpan]::Parse($At))
if ($start -le [DateTime]::Now) { $start = $start.AddDays(1) }
$trigger.StartBoundary = $start.ToString("yyyy-MM-dd'T'HH:mm:ss")
$trigger.DaysInterval = 1
$trigger.Enabled = $true
$action = $definition.Actions.Create(0)
$action.Path = $config.NODE_PATH
$action.Arguments = '"{0}" "{1}"' -f $runner, $configPathResolved
$action.WorkingDirectory = $config.PROJECT_ROOT

if ($ExportXmlPath) {
    $definition.XmlText | Set-Content -LiteralPath $ExportXmlPath -Encoding Unicode
    Write-Output "XML tugas diekspor ke $ExportXmlPath. Jadwal belum dipasang."
} elseif ($PSCmdlet.ShouldProcess($TaskName, 'Pasang atau perbarui tugas backup harian')) {
    $parameters = @{
        TaskName = $TaskName
        Xml = $definition.XmlText
        Force = $true
        User = $Credential.UserName
        Password = $Credential.GetNetworkCredential().Password
    }
    Register-ScheduledTask @parameters | Out-Null
    Get-ScheduledTaskInfo -TaskName $TaskName | Select-Object TaskName, NextRunTime, LastTaskResult
}
