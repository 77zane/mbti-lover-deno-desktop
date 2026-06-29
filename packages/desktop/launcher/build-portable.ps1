# Zips the deno-desktop bundle (dist/MBTI-Lover/) into an unzip-and-run portable archive.
# The bundle already contains the icon-bearing MBTI-Lover.exe launcher (built by
# build-launcher.ps1, which compiles straight into the bundle), plus laufey.exe + the
# runtime dll + CEF. We just drop the app icon next to it and zip the whole folder, so
# it unzips to a MBTI-Lover/ folder where the user double-clicks MBTI-Lover.exe.
$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "../../..")
$bundleDir = Join-Path $repoRoot "dist\MBTI-Lover"
$iconIco = Join-Path $repoRoot "packages\desktop\assets\icon.ico"
$zipPath = Join-Path $repoRoot "dist\MBTI-Lover-Portable.zip"

if (!(Test-Path (Join-Path $bundleDir "MBTI-Lover.exe"))) {
  throw "Launcher MBTI-Lover.exe not found in the bundle. Run 'pnpm desktop:build' then 'pnpm desktop:launcher' first."
}

if (Test-Path $iconIco) { Copy-Item $iconIco (Join-Path $bundleDir "app.ico") -Force }

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory(
  $bundleDir, $zipPath,
  [System.IO.Compression.CompressionLevel]::Optimal,
  $true # include the MBTI-Lover base directory inside the zip
)
$mb = [math]::Round((Get-Item $zipPath).Length / 1MB, 1)
Write-Host "OK portable zip: $zipPath ($mb MB)"
