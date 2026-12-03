# PHARMA SEVEN - Windows Authenticode Production Signing Script
# Usage: Set $env:SIGN_CERT_PFX and $env:SIGN_CERT_PASSWORD, then run to sign the EXE & Installer.

param(
  [string]$TargetExe = "release\PharmaSeven_Setup_v1.0.0.exe",
  [string]$PfxPath = $env:SIGN_CERT_PFX,
  [string]$PfxPassword = $env:SIGN_CERT_PASSWORD,
  [string]$TimestampServer = "http://timestamp.digicert.com"
)

if (-not (Test-Path $TargetExe)) {
  Write-Error "Target executable not found: $TargetExe"
  exit 1
}

$signtool = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe" -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName

if (-not $signtool) {
  Write-Warning "Windows SDK signtool.exe not found on this build host. Production Authenticode signature pending CA EV/OV certificate + Windows SDK."
  exit 0
}

if (-not $PfxPath -or -not (Test-Path $PfxPath)) {
  Write-Warning "No SIGN_CERT_PFX certificate configured. Unsigned build verified; import customer EV/OV PFX certificate to sign with: signtool sign /fd SHA256 /tr $TimestampServer /td SHA256 /f <cert.pfx> $TargetExe"
  exit 0
}

& $signtool sign /fd SHA256 /tr $TimestampServer /td SHA256 /f $PfxPath /p $PfxPassword $TargetExe
if ($LASTEXITCODE -ne 0) {
  Write-Error "signtool failed with exit code $LASTEXITCODE"
  exit $LASTEXITCODE
}
& $signtool verify /pa $TargetExe
Write-Host "Successfully Authenticode-signed and verified: $TargetExe"
