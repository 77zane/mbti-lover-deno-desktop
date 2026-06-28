$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "../../..")
$source = Join-Path $PSScriptRoot "MBTILoverLauncher.cs"
$outputDir = Join-Path $repoRoot "dist/MBTI-Lover"
$output = Join-Path $outputDir "MBTI-Lover.exe"
$csc = Join-Path $env:WINDIR "Microsoft.NET/Framework64/v4.0.30319/csc.exe"

if (!(Test-Path $csc)) {
  throw "Could not find csc.exe at $csc"
}

if (!(Test-Path $outputDir)) {
  throw "Desktop bundle not found at $outputDir. Run `pnpm desktop:build` first."
}

& $csc /nologo /target:winexe /optimize+ /reference:System.Windows.Forms.dll /out:$output $source
