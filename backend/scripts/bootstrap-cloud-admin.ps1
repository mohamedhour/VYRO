$ErrorActionPreference = 'Stop'

function Convert-SecureToPlainText([System.Security.SecureString]$SecureValue) {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureValue)
    try {
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

$tidbSecure = Read-Host 'TiDB database password (the new one)' -AsSecureString
$adminSecure = Read-Host 'Choose a new admin login password (12+ characters)' -AsSecureString
$adminName = Read-Host 'Admin owner name'
$adminEmail = Read-Host 'Admin owner email'

try {
    $tidbPlain = [string](Convert-SecureToPlainText $tidbSecure)
    $adminPlain = [string](Convert-SecureToPlainText $adminSecure)
    if ([string]::IsNullOrEmpty($tidbPlain)) { throw 'TiDB password was blank. Run this script again and enter the new database password at the first prompt.' }
    if ($adminPlain.Length -lt 12) { throw 'Admin password must contain at least 12 characters. Run this script again and choose a longer password at the second prompt.' }
    $payload = @{ tidbPassword = $tidbPlain; adminPassword = $adminPlain; fullName = $adminName; email = $adminEmail } | ConvertTo-Json -Compress
    $payload | node backend/scripts/bootstrap-cloud-admin.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Admin setup failed. Check the message above.' }
}
finally {
    $tidbPlain = $null
    $adminPlain = $null
    $payload = $null
    if ($tidbSecure) { $tidbSecure.Dispose() }
    if ($adminSecure) { $adminSecure.Dispose() }
}
