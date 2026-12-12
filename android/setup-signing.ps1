# One-time permanent signing provisioning. Never commit the private key.
$ErrorActionPreference = 'Stop'
$repo = 'Berserky/Aegiron-Infinite-Realms'
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'Install GitHub CLI (gh) and authenticate as Berserky.' }
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) { throw 'Install Java JDK 17+ and add its bin folder to PATH.' }
& gh auth status
if ($LASTEXITCODE -ne 0) { throw 'Run gh auth login first.' }
$dir = Join-Path $env:USERPROFILE '.aegiron-signing'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$key = Join-Path $dir 'aegiron.p12'
$cert = Join-Path $dir 'aegiron-public.der'
$secure = Read-Host 'Permanent keystore password (at least 12 characters; keep it safe)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:AEGIRON_SETUP_PASS = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  if ($env:AEGIRON_SETUP_PASS.Length -lt 12) { throw 'Use at least 12 characters.' }
  $existing = & gh secret list --repo $repo --json name
  if ($LASTEXITCODE -ne 0) { throw 'Cannot check existing signing configuration.' }
  $names = @($existing | ConvertFrom-Json | ForEach-Object {$_.name})
  if (-not (Test-Path $key)) {
    if ('AEGIRON_KEYSTORE_B64' -in $names -or 'AEGIRON_CERT_SHA256' -in $names) { throw 'Signing secrets already exist. Restore the original key instead of creating another.' }
    & keytool -genkeypair -alias aegiron -keyalg RSA -keysize 3072 -validity 36500 -storetype PKCS12 -keystore $key -storepass:env AEGIRON_SETUP_PASS -keypass:env AEGIRON_SETUP_PASS -dname 'CN=Aegiron Infinite Realms'
    if ($LASTEXITCODE -ne 0) { throw 'Could not create key.' }
  }
  & keytool -exportcert -alias aegiron -keystore $key -storetype PKCS12 -storepass:env AEGIRON_SETUP_PASS -file $cert
  if ($LASTEXITCODE -ne 0) { throw 'Wrong password or invalid keystore.' }
  $pin = (Get-FileHash $cert -Algorithm SHA256).Hash.ToLowerInvariant()
  if ('AEGIRON_CERT_SHA256' -in $names) {
    Write-Host 'A certificate pin is already configured. Refusing to replace it. Keep the original key; rerun the workflow from GitHub.'
    return
  }
  [Convert]::ToBase64String([IO.File]::ReadAllBytes($key)) | & gh secret set AEGIRON_KEYSTORE_B64 --repo $repo
  if ($LASTEXITCODE -ne 0) { throw 'Keystore secret failed.' }
  $env:AEGIRON_SETUP_PASS | & gh secret set AEGIRON_KEYSTORE_PASSWORD --repo $repo
  if ($LASTEXITCODE -ne 0) { throw 'Password secret failed.' }
  $pin | & gh secret set AEGIRON_CERT_SHA256 --repo $repo
  if ($LASTEXITCODE -ne 0) { throw 'Certificate pin secret failed.' }
  Write-Host "PASS. Back up $key securely and retain your password. Certificate SHA-256: $pin"
  Write-Host 'GitHub Actions: Build Aegiron Android -> Run workflow (main).'
} finally {
  Remove-Item Env:AEGIRON_SETUP_PASS -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
