$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "../../..")
$bundleDir = Join-Path $repoRoot "dist/MBTI-Lover"
$target = Join-Path $repoRoot "dist/MBTI-Lover-Portable.exe"
$sed = Join-Path $env:TEMP "mbti-lover-iexpress.sed"

if (!(Test-Path (Join-Path $bundleDir "MBTI-Lover.exe"))) {
  throw "Launcher not found. Run `pnpm desktop:build` and `pnpm desktop:launcher` first."
}

$files = Get-ChildItem $bundleDir -File | Sort-Object Name
$sourceFiles = New-Object System.Collections.Generic.List[string]
$strings = New-Object System.Collections.Generic.List[string]
$index = 0

foreach ($file in $files) {
  $key = "FILE$index"
  $sourceFiles.Add("%$key%=")
  $strings.Add("$key=$($file.Name)")
  $index++
}

$fileList = ($sourceFiles -join "`r`n")
$stringList = ($strings -join "`r`n")

$sedContent = @"
[Version]
Class=IEXPRESS
SEDVersion=3
[Options]
PackagePurpose=InstallApp
ShowInstallProgramWindow=0
HideExtractAnimation=1
UseLongFileName=1
InsideCompressed=0
CAB_FixedSize=0
CAB_ResvCodeSigning=0
RebootMode=N
InstallPrompt=
DisplayLicense=
FinishMessage=
TargetName=$target
FriendlyName=MBTI Lover
AppLaunched=MBTI-Lover.exe
PostInstallCmd=<None>
AdminQuietInstCmd=
UserQuietInstCmd=
SourceFiles=SourceFiles
[SourceFiles]
SourceFiles0=$bundleDir\
[SourceFiles0]
$fileList
[Strings]
$stringList
"@

Set-Content -Path $sed -Value $sedContent -Encoding ASCII
& iexpress.exe /N /Q $sed
