[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path -Parent $PSScriptRoot
$deploy = Join-Path $root 'deploy\windows'
foreach ($script in @('Install-AppService.ps1', 'Install-IisProxy.ps1')) {
    $tokens = $null
    $parseErrors = $null
    $null = [Management.Automation.Language.Parser]::ParseFile((Join-Path $deploy $script), [ref]$tokens, [ref]$parseErrors)
    if ($parseErrors.Count) { throw ($parseErrors | Out-String) }
}
foreach ($script in @('Install-OperationsTask.ps1','Invoke-Release.ps1')) {
    $tokens = $null; $parseErrors = $null
    $null = [Management.Automation.Language.Parser]::ParseFile((Join-Path $root "deploy\operations\$script"), [ref]$tokens, [ref]$parseErrors)
    if ($parseErrors.Count) { throw ($parseErrors | Out-String) }
}
$temp = Join-Path ([IO.Path]::GetTempPath()) ('dpupkp-proxy-test-' + [guid]::NewGuid().ToString('N'))
$temp = [IO.Path]::GetFullPath($temp)
New-Item -ItemType Directory -Path $temp | Out-Null
function Assert-True([bool]$Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
function Ip-Number([string]$Address) {
    $b = ([Net.IPAddress]::Parse($Address)).GetAddressBytes()
    return [long]($b[0] * 16777216L + $b[1] * 65536L + $b[2] * 256L + $b[3])
}
try {
    $config = Get-Content (Join-Path $deploy 'iis.example.json') -Raw | ConvertFrom-Json
    $config.ListenAddress = '192.168.17.10'
    $config.AllowedSubnets = @('192.168.17.0/24', '10.5.0.0/16', '10.5.1.0/24')
    $config.CertificateThumbprint = '1234567890123456789012345678901234567890'
    $config.ProxyRoot = Join-Path $temp 'iis'
    $path = Join-Path $temp 'iis.json'
    $render = Join-Path $temp 'web.config'
    $config | ConvertTo-Json | Set-Content -LiteralPath $path -Encoding UTF8
    $plan = & (Join-Path $deploy 'Install-IisProxy.ps1') -ConfigPath $path -RenderPath $render
    [xml]$xml = Get-Content -LiteralPath $render -Raw
    $web = $xml.configuration.'system.webServer'
    Assert-True ($web.security.requestFiltering.requestLimits.maxAllowedContentLength -eq '65536') 'IIS default body limit mismatch.'
    $locations = @($xml.SelectNodes('/configuration/location'))
    Assert-True ($locations.Count -eq 2) 'IIS must scope upload limits to the two upload routes.'
    $uploadLimit = $xml.SelectSingleNode('/configuration/location[@path="api/upload"]/system.webServer/security/requestFiltering/requestLimits')
    Assert-True ($uploadLimit.GetAttribute('maxAllowedContentLength') -eq '1074790400') 'IIS upload limit mismatch.'
    $newsLimit = $xml.SelectSingleNode('/configuration/location[@path="api/project-news"]/system.webServer/security/requestFiltering/requestLimits')
    Assert-True ($newsLimit.GetAttribute('maxAllowedContentLength') -eq '5242880') 'IIS project news limit mismatch.'
    $proxyRule = $web.rewrite.rules.rule | Where-Object name -EQ 'Node loopback'
    Assert-True ($proxyRule.action.url -eq 'http://127.0.0.1:3000/{R:1}') 'Backend must use loopback.'
    Assert-True (($proxyRule.serverVariables.set | Where-Object name -EQ 'HTTP_X_FORWARDED_FOR').value -eq '{REMOTE_ADDR}') 'Proxy must replace spoofed client IP.'
    Assert-True (($proxyRule.serverVariables.set | Where-Object name -EQ 'HTTP_X_REAL_IP').value -eq '{REMOTE_ADDR}') 'Guest visit limits need the trusted connection address.'
    Assert-True (($proxyRule.serverVariables.set | Where-Object name -EQ 'HTTP_X_FORWARDED_PROTO').value -eq 'https') 'TLS forwarding missing.'
    Assert-True ($web.httpErrors.existingResponse -eq 'PassThrough') 'Health 503 must pass through IIS.'
    Assert-True ((Get-Content $render -Raw) -notmatch '__HOST|__PORT') 'Unresolved template variable.'
    foreach ($probe in @(@('192.168.17.42', $false), @('10.5.1.20', $false), @('127.0.0.1', $false), @('192.168.18.1', $true), @('10.4.255.255', $true), @('8.8.8.8', $true), @('255.255.255.255', $true))) {
        $number = Ip-Number $probe[0]
        $isBlocked = $false
        foreach ($range in $plan.BlockedRanges) {
            $parts = $range.Split('-')
            if ($number -ge (Ip-Number $parts[0]) -and $number -le (Ip-Number $parts[1])) { $isBlocked = $true }
        }
        Assert-True ($isBlocked -eq $probe[1]) "Wrong firewall complement for $($probe[0])."
    }
    & (Join-Path $deploy 'Install-IisProxy.ps1') -ConfigPath $path -WhatIf
    Assert-True (-not (Test-Path -LiteralPath $config.ProxyRoot)) 'WhatIf touched the IIS root.'
    foreach ($invalid in @('0.0.0.0/0', '8.8.8.0/24', '192.168.17.1/24', '192.168.0.0/8', '10.0.0.0/33')) {
        $config.AllowedSubnets = @($invalid)
        $config | ConvertTo-Json | Set-Content -LiteralPath $path -Encoding UTF8
        $rejected = $false
        try { & (Join-Path $deploy 'Install-IisProxy.ps1') -ConfigPath $path -WhatIf } catch { $rejected = $true }
        Assert-True $rejected "Unsafe subnet accepted: $invalid"
    }
    $service = Get-Content (Join-Path $deploy 'service.example.json') -Raw | ConvertFrom-Json
    $service.ServiceName = 'DPUPKP-Test-' + [guid]::NewGuid().ToString('N')
    $service.NssmPath = Join-Path $temp 'nssm.exe'
    $service.NodePath = (Get-Command node.exe).Source
    $service.AppDirectory = Join-Path $temp 'app'
    $service.EnvFile = Join-Path $temp 'runtime.env'
    $service.UploadDirectory = Join-Path $temp 'uploads'
    $service.LogDirectory = Join-Path $temp 'logs'
    New-Item -ItemType Directory -Path $service.AppDirectory | Out-Null
    foreach ($file in @($service.NssmPath, $service.EnvFile, (Join-Path $service.AppDirectory 'server.js'), (Join-Path $service.AppDirectory 'session-secret.cjs'))) {
        New-Item -ItemType File -Path $file | Out-Null
    }
    $servicePath = Join-Path $temp 'service.json'
    $service | ConvertTo-Json | Set-Content -LiteralPath $servicePath -Encoding UTF8
    & (Join-Path $deploy 'Install-AppService.ps1') -ConfigPath $servicePath -WhatIf
    Assert-True (-not (Get-Service -Name $service.ServiceName -ErrorAction SilentlyContinue)) 'WhatIf registered a service.'
    Assert-True (-not (Test-Path -LiteralPath $service.LogDirectory)) 'WhatIf created service logs.'
    $opsConfig = Join-Path $temp 'ops.json'
    '{}' | Set-Content -LiteralPath $opsConfig -Encoding UTF8
    $envFile = Join-Path $temp 'maintenance.env'
    'RETENTION_DATABASE_URL=fixture' | Set-Content -LiteralPath $envFile -Encoding UTF8
    foreach ($kind in @('Retention','Monitor')) {
        $taskXml = Join-Path $temp "$kind.xml"
        & (Join-Path $root 'deploy\operations\Install-OperationsTask.ps1') -Kind $kind -ConfigPath $opsConfig -EnvFile $envFile -NodePath $service.NodePath -ExportXmlPath $taskXml
        [xml]$definition = Get-Content -LiteralPath $taskXml -Raw
        Assert-True ($definition.Task.Settings.MultipleInstancesPolicy -eq 'IgnoreNew') 'Operations job must not overlap.'
        Assert-True ($definition.Task.Principals.Principal.RunLevel -eq 'LeastPrivilege') 'Operations job must not elevate.'
        Assert-True (-not (Get-ScheduledTask -TaskName "DPUPKP-$kind" -ErrorAction SilentlyContinue)) 'Export unexpectedly registered a task.'
    }
    $beforePlan = @(Get-ChildItem -LiteralPath $temp).Count
    & (Join-Path $root 'deploy\operations\Invoke-Release.ps1') -ReleaseDirectory (Join-Path $temp 'release') -ExpectedManifestSha256 ('a' * 64) -Environment staging -RuntimeEnvFile $service.EnvFile -MigrationEnvFile $envFile -BackupConfig $opsConfig -HealthOrigin 'https://arsip-staging.dpupkp.local' -StateDirectory (Join-Path $temp 'state') -SchemaCompatibilityReviewed -ServiceName DPUPKP-Staging-Archive -NodePath $service.NodePath -NssmPath $service.NssmPath -WhatIf
    Assert-True (@(Get-ChildItem -LiteralPath $temp).Count -eq $beforePlan) 'Release WhatIf changed files.'
    Write-Output '[PASS] PowerShell parsing, IIS rendering, firewall range boundaries, unsafe subnet rejection, and side-effect-free WhatIf.'
} finally {
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    if ($temp.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $temp) -like 'dpupkp-proxy-test-*') {
        Remove-Item -LiteralPath $temp -Recurse -Force
    }
}
