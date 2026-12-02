# One-time setup on a new Windows PC. Run from this folder:  powershell -ExecutionPolicy Bypass -File setup.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

foreach ($tool in "node", "py", "ffmpeg") {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Missing '$tool'. Install it first (see SETUP.md)." }
}

Write-Host "== vendor submodule"
git submodule update --init

Write-Host "== npm packages"
npm install
if (-not $?) { throw "npm install failed" }

Write-Host "== Python venv (.venv)"
if (-not (Test-Path .venv)) { py -3.12 -m venv .venv }
.\.venv\Scripts\python -m pip install --upgrade pip
.\.venv\Scripts\python -m pip install -r requirements.txt

Write-Host "== Kokoro voice model (~340 MB)"
New-Item -ItemType Directory -Force models\kokoro | Out-Null
$base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
foreach ($f in "kokoro-v1.0.onnx", "voices-v1.0.bin") {
  if (-not (Test-Path "models\kokoro\$f")) { Invoke-WebRequest "$base/$f" -OutFile "models\kokoro\$f" }
}

Write-Host "== Done. Try:  npm run loom   (then open http://localhost:4747)"
