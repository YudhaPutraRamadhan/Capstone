[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)][string]$ConfigPath,
    # Render the site file for review without touching IIS, services or firewall.
    [string]$RenderPath
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
if ($config.SiteName -notmatch '^[A-Za-z][A-Za-z0-9-]{2,63}$') { throw 'SiteName tidak valid.' }
$dnsName = [string]$config.Hostname
if ($dnsName.Length -gt 253 -or -not $dnsName.Contains('.')) { throw 'Hostname DNS internal harus lengkap.' }
foreach ($label in $dnsName.Split('.')) {
    if ($label -notmatch '^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$') { throw 'Hostname tidak valid.' }
}
if ([int]$config.BackendPort -lt 1024 -or [int]$config.BackendPort -gt 65535) { throw 'BackendPort harus 1024-65535.' }
if ($config.ProxyRoot -notmatch '^[A-Za-z]:[\\/]' -or $config.ProxyRoot -match '["\r\n]') { throw 'ProxyRoot harus path lokal absolut.' }
$config.ProxyRoot = [IO.Path]::GetFullPath($config.ProxyRoot).TrimEnd('\', '/')
if ($config.ProxyRoot.Length -le 3) { throw 'ProxyRoot harus folder khusus.' }

function ConvertTo-IpNumber([string]$Address) {
    $ip = $null
    if (-not [Net.IPAddress]::TryParse($Address, [ref]$ip) -or $ip.AddressFamily -ne 'InterNetwork' -or $ip.ToString() -ne $Address) {
        throw "IPv4 tidak valid: $Address"
    }
    $bytes = $ip.GetAddressBytes()
    return [long]($bytes[0] * 16777216L + $bytes[1] * 65536L + $bytes[2] * 256L + $bytes[3])
}
function ConvertFrom-IpNumber([long]$Number) {
    return '{0}.{1}.{2}.{3}' -f (($Number -shr 24) -band 255), (($Number -shr 16) -band 255), (($Number -shr 8) -band 255), ($Number -band 255)
}
function Test-PrivateIp([long]$Number) {
    return (($Number -ge 167772160 -and $Number -le 184549375) -or
        ($Number -ge 2886729728 -and $Number -le 2887778303) -or
        ($Number -ge 3232235520 -and $Number -le 3232301055))
}
$listen = ConvertTo-IpNumber ([string]$config.ListenAddress)
if (-not (Test-PrivateIp $listen)) { throw 'ListenAddress harus IPv4 LAN privat milik PC kantor.' }
$ranges = @()
if (@($config.AllowedSubnets).Count -eq 0) { throw 'Isi AllowedSubnets dari administrator jaringan kantor.' }
foreach ($cidr in $config.AllowedSubnets) {
    if ($cidr -notmatch '^([0-9.]+)/([0-9]{1,2})$') { throw "CIDR tidak valid: $cidr" }
    $start = ConvertTo-IpNumber $Matches[1]
    $prefix = [int]$Matches[2]
    if ($prefix -lt 8 -or $prefix -gt 32) { throw 'Subnet harus privat, dengan prefix /8 sampai /32.' }
    $size = [long][Math]::Pow(2, 32 - $prefix)
    $end = $start + $size - 1
    if (($start % $size) -ne 0 -or -not (Test-PrivateIp $start) -or -not (Test-PrivateIp $end)) { throw "Gunakan network CIDR privat yang tepat: $cidr" }
    $ranges += [pscustomobject]@{ Start = $start; End = $end }
}
$thumbprint = ([string]$config.CertificateThumbprint).Replace(' ', '')
if ($thumbprint -notmatch '^[A-Fa-f0-9]{40}$') { throw 'Isi CertificateThumbprint dari sertifikat LocalMachine\My.' }

# Explicit deny rules take precedence over any old broad IIS/HTTP allow rules.
# Exclude loopback from the complement so local operations stay possible.
$excluded = @($ranges) + @([pscustomobject]@{ Start = 2130706432L; End = 2147483647L })
$cursor = 0L
$blocked = @()
foreach ($range in ($excluded | Sort-Object Start)) {
    if ($range.Start -gt $cursor) { $blocked += "$(ConvertFrom-IpNumber $cursor)-$(ConvertFrom-IpNumber ($range.Start - 1))" }
    $cursor = [Math]::Max($cursor, $range.End + 1)
}
if ($cursor -le 4294967295L) { $blocked += "$(ConvertFrom-IpNumber $cursor)-255.255.255.255" }

$template = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'web.config.template') -Raw
$webConfig = $template.Replace('__HOST_PATTERN__', [regex]::Escape($dnsName)).Replace('__HOST__', $dnsName).Replace('__PORT__', [string]$config.BackendPort)
$null = [xml]$webConfig
if ($RenderPath) {
    if ($PSCmdlet.ShouldProcess($RenderPath, 'Tulis pratinjau web.config saja')) {
        if (Test-Path -LiteralPath $RenderPath) { throw 'RenderPath sudah ada; pilih file baru.' }
        [IO.File]::WriteAllText([IO.Path]::GetFullPath($RenderPath), $webConfig, (New-Object Text.UTF8Encoding($false)))
        [pscustomobject]@{ ListenAddress = $config.ListenAddress; AllowedSubnets = $config.AllowedSubnets; BlockedRanges = $blocked }
    }
    return
}
Write-Verbose ("Listen {0}:80/443; allow {1}; deny outside {2}" -f $config.ListenAddress, ($config.AllowedSubnets -join ','), ($blocked -join ','))
if (-not $PSCmdlet.ShouldProcess($config.SiteName, 'Pasang IIS HTTPS reverse proxy dan firewall intranet')) { return }
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Jalankan PowerShell sebagai administrator.' }
Import-Module WebAdministration
Import-Module NetSecurity
if (-not (Get-NetIPAddress -AddressFamily IPv4 -IPAddress $config.ListenAddress -ErrorAction SilentlyContinue)) { throw 'ListenAddress tidak terpasang pada PC ini.' }
$profiles = Get-NetFirewallProfile -PolicyStore ActiveStore
if ($profiles | Where-Object { -not $_.Enabled }) { throw 'Aktifkan Windows Firewall seluruh profil terlebih dahulu sesuai kebijakan kantor.' }
if ($profiles | Where-Object { $_.AllowLocalFirewallRules -eq 'False' }) { throw 'GPO menolak rule firewall lokal; minta administrator menerapkan rule melalui kebijakan kantor.' }
if ((Test-Path "IIS:\Sites\$($config.SiteName)") -or (Test-Path "IIS:\AppPools\$($config.SiteName)")) { throw 'Site/app pool sudah ada; pemasang tidak menimpanya.' }
foreach ($site in @(Get-Website | Where-Object Name -Like 'DPUPKP-*')) {
    foreach ($binding in $site.Bindings.Collection) {
        if ($binding.bindingInformation -like "$($config.ListenAddress):80:*" -or $binding.bindingInformation -like "$($config.ListenAddress):443:*") {
            throw 'Site DPUPKP lain memakai IP ini. Staging harus memakai IP/VM terpisah agar firewall tidak mengganggu produksi.'
        }
    }
}
if (Test-Path -LiteralPath $config.ProxyRoot) { throw 'ProxyRoot harus folder baru khusus web.config, terpisah dari aplikasi/data.' }
$certificate = Get-Item "Cert:\LocalMachine\My\$thumbprint"
if (-not $certificate.HasPrivateKey -or $certificate.NotAfter -le (Get-Date) -or $certificate.NotBefore -gt (Get-Date)) { throw 'Sertifikat belum valid, kedaluwarsa atau tidak memiliki private key.' }
if ($dnsName -notin @($certificate.DnsNameList | ForEach-Object Unicode)) { throw 'SAN sertifikat harus memuat hostname tepat ini.' }
if (-not (Get-WebGlobalModule | Where-Object Name -EQ 'RewriteModule')) { throw 'Pasang IIS URL Rewrite 2 terlebih dahulu.' }
$proxy = Get-WebConfiguration -PSPath 'MACHINE/WEBROOT/APPHOST' -Filter 'system.webServer/proxy'
if (-not $proxy) { throw 'Pasang IIS Application Request Routing 3 terlebih dahulu.' }
foreach ($attribute in @('responseBufferLimit', 'minResponseBuffer')) {
    if ($attribute -notin @($proxy.Attributes | ForEach-Object Name)) { throw 'ARR tidak mendukung konfigurasi streaming yang diperlukan.' }
}
$existingRules = Get-NetFirewallRule -Name "$($config.SiteName)-*" -ErrorAction SilentlyContinue
if ($existingRules) { throw 'Rule firewall nama ini sudah ada; periksa pemasangan sebelumnya.' }

$backupName = 'DPUPKP-before-proxy-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
Backup-WebConfiguration -Name $backupName
try {
    # Install deny rules before creating listeners. A failure leaves the site stopped.
    $common = @{ Direction = 'Inbound'; Protocol = 'TCP'; LocalAddress = $config.ListenAddress; LocalPort = @(80, 443); Group = $config.SiteName }
    New-NetFirewallRule @common -Name "$($config.SiteName)-Outside" -DisplayName "$($config.SiteName) outside intranet" -Action Block -Profile Any -RemoteAddress $blocked | Out-Null
    New-NetFirewallRule @common -Name "$($config.SiteName)-Public" -DisplayName "$($config.SiteName) public network" -Action Block -Profile Public -RemoteAddress Any | Out-Null
    New-NetFirewallRule @common -Name "$($config.SiteName)-LAN" -DisplayName "$($config.SiteName) LAN HTTPS" -Action Allow -Profile Domain,Private -RemoteAddress $config.AllowedSubnets | Out-Null
    New-NetFirewallRule -Name "$($config.SiteName)-Node" -DisplayName "$($config.SiteName) deny direct Node" -Group $config.SiteName -Direction Inbound -Protocol TCP -LocalAddress $config.ListenAddress -LocalPort $config.BackendPort -RemoteAddress Any -Action Block -Profile Any | Out-Null
    New-Item -Path $config.ProxyRoot -ItemType Directory | Out-Null
    [IO.File]::WriteAllText((Join-Path $config.ProxyRoot 'web.config'), $webConfig, (New-Object Text.UTF8Encoding($false)))
    New-WebAppPool -Name $config.SiteName | Out-Null
    Set-ItemProperty "IIS:\AppPools\$($config.SiteName)" -Name managedRuntimeVersion -Value ''
    Set-ItemProperty "IIS:\AppPools\$($config.SiteName)" -Name processModel.identityType -Value 4
    New-Website -Name $config.SiteName -ApplicationPool $config.SiteName -PhysicalPath $config.ProxyRoot -IPAddress $config.ListenAddress -Port 80 -HostHeader $dnsName -Force | Out-Null
    Stop-Website -Name $config.SiteName
    New-WebBinding -Name $config.SiteName -IPAddress $config.ListenAddress -Port 443 -HostHeader $dnsName -Protocol https -SslFlags 1
    (Get-WebBinding -Name $config.SiteName -Protocol https).AddSslCertificate($thumbprint, 'My')
    foreach ($entry in @(@('enabled', $true), @('preserveHostHeader', $true), @('reverseRewriteHostInResponseHeaders', $false), @('timeout', '00:11:00'), @('responseBufferLimit', 0), @('minResponseBuffer', 0))) {
        Set-WebConfigurationProperty -PSPath 'MACHINE/WEBROOT/APPHOST' -Filter 'system.webServer/proxy' -Name $entry[0] -Value $entry[1]
    }
    foreach ($name in @('HTTP_X_FORWARDED_FOR', 'HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_HOST', 'HTTP_X_FORWARDED_PROTO', 'HTTP_X_FORWARDED_PORT')) {
        Add-WebConfigurationProperty -PSPath 'MACHINE/WEBROOT/APPHOST' -Location $config.SiteName -Filter 'system.webServer/rewrite/allowedServerVariables' -Name '.' -Value @{ name = $name }
    }
    # Both IIS and its app pool are managed by Windows services on boot.
    Set-ItemProperty "IIS:\Sites\$($config.SiteName)" -Name serverAutoStart -Value $true
    Set-ItemProperty "IIS:\Sites\$($config.SiteName)" -Name logFile.logExtFileFlags -Value 'Date,Time,Method,UriStem,HttpStatus,HttpSubStatus,Win32Status,TimeTaken'
    Set-Service -Name W3SVC -StartupType Automatic
    Start-Service -Name W3SVC
    Start-Website -Name $config.SiteName
    Write-Output "IIS aktif: https://$dnsName (backup konfigurasi IIS: $backupName). Lanjutkan acceptance test dari PC staf."
} catch {
    Stop-Website -Name $config.SiteName -ErrorAction SilentlyContinue
    Write-Warning "Pemasangan belum selesai. Site dihentikan; deny firewall dipertahankan. Backup IIS: $backupName"
    throw
}
