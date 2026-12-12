# Run before uninstalling the old debug APK. Requires adb, USB debugging and a USB cable.
$ErrorActionPreference = 'Stop'
$adb = (Get-Command adb -ErrorAction Stop).Source
& $adb get-state
if ($LASTEXITCODE -ne 0) { throw 'Authorize this computer on the phone.' }
$dest = Join-Path $env:USERPROFILE 'Aegiron-Models-Migration'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$specs = @(
 @{Source='files/model.gguf'; Name='aegiron-qwen.gguf';Hash='6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e'},
 @{Source='files/art/Q8.gguf'; Name='aegiron-sdxl-q8.gguf';Hash='c25a143954d00f6eed6235cbe0f26d2a4e68c9f3452bef33bc6ffa3b3073856b'},
 @{Source='files/art/Q4.gguf'; Name='aegiron-sdxl-q4.gguf';Hash='1f64d77cbd8aee3ee1a0ae6e58ea64ba39308721150f38cfaa5ee57e9d4fd106'}
)
& $adb shell mkdir -p /sdcard/Documents/Aegiron-Models
if ($LASTEXITCODE -ne 0) { throw 'Could not create shared folder.' }
$count=0
foreach ($s in $specs) {
  & $adb shell run-as com.aegiron.realms test -f $s.Source
  if ($LASTEXITCODE -ne 0) { Write-Host "Missing or inaccessible: $($s.Name)"; continue }
  $out = Join-Path $dest $s.Name
  if ((-not (Test-Path $out)) -or ((Get-FileHash $out -Algorithm SHA256).Hash.ToLowerInvariant() -ne $s.Hash)) {
    $tmp = "$out.part"
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName=$adb
    $psi.Arguments="exec-out run-as com.aegiron.realms cat $($s.Source)"
    $psi.UseShellExecute=$false; $psi.RedirectStandardOutput=$true
    $proc=[System.Diagnostics.Process]::Start($psi)
    $file=[IO.File]::Open($tmp,[IO.FileMode]::Create)
    try { $proc.StandardOutput.BaseStream.CopyTo($file) } finally { $file.Dispose() }
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0 -or (Get-FileHash $tmp -Algorithm SHA256).Hash.ToLowerInvariant() -ne $s.Hash) { Remove-Item $tmp -ErrorAction SilentlyContinue; throw "Invalid copy of $($s.Name); do NOT uninstall." }
    Move-Item -Force $tmp $out
  }
  & $adb push $out "/sdcard/Documents/Aegiron-Models/$($s.Name)"
  if ($LASTEXITCODE -ne 0) { throw 'Transfer failed. Do NOT uninstall.' }
  $check = & $adb shell sha256sum "/sdcard/Documents/Aegiron-Models/$($s.Name)"
  if ($LASTEXITCODE -ne 0 -or (($check -split '\s+')[0]).ToLowerInvariant() -ne $s.Hash) { throw 'Phone copy failed verification. Do NOT uninstall.' }
  $count++
  Write-Host "PASS: $($s.Name)"
}
if ($count -eq 0) { throw 'No accessible models were recovered. Do NOT uninstall.' }
Write-Host "Verified $count model(s). Export campaign(s) using the old app. Confirm both Qwen and SDXL were recovered before uninstalling."
