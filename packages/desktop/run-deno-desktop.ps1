param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("dev", "build", "msi")]
  [string] $Mode
)

$ErrorActionPreference = "Stop"

$deno = (Get-Command deno.exe -ErrorAction SilentlyContinue).Source
if (!$deno) {
  $deno = Join-Path $env:USERPROFILE ".deno/bin/deno.exe"
}

if (!(Test-Path $deno)) {
  throw "Deno was not found. Install it from https://deno.com/ or run: irm https://deno.land/install.ps1 | iex"
}

if ($Mode -eq "dev") {
  & $deno task desktop:dev
} elseif ($Mode -eq "msi") {
  & $deno task desktop:msi
} else {
  & $deno task desktop:build
}
