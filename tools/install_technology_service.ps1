$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

py -3 -m pip install --upgrade pip
py -3 -m pip install -r requirements-technology.txt

# Instant Meshes 2026 CLI: descarga pública gratuita y verificación SHA-256 antes de extraer.
$engineDir = Join-Path $PSScriptRoot 'engines\instant-meshes-2026'
$zipPath = Join-Path $env:TEMP 'InstantMeshes2026_Win64.zip'
$url = 'https://github.com/MondRubberduck/instant-meshes-2026/releases/download/v1.0.0/InstantMeshes2026_Win64.zip'
$expected = '0e8b6b2241b1bb6001b531bb33b68f160911a5a0b442f55842b046adafc021dc'
Write-Host 'Descargando Instant Meshes 2026 (CLI)...'
Invoke-WebRequest -Uri $url -OutFile $zipPath
$actual = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw "SHA-256 no coincide para Instant Meshes. Se cancela la instalación." }
New-Item -ItemType Directory -Force -Path $engineDir | Out-Null
Expand-Archive -Path $zipPath -DestinationPath $engineDir -Force
$cli = Get-ChildItem -Path $engineDir -Filter 'InstantMeshes2026CLI.exe' -Recurse | Select-Object -First 1
if (-not $cli) { throw 'El paquete no contiene InstantMeshes2026CLI.exe' }
[Environment]::SetEnvironmentVariable('DINOLAB_INSTANTMESHES', $cli.FullName, 'User')
$env:DINOLAB_INSTANTMESHES = $cli.FullName

Write-Host 'DinoLabTech instalado.' -ForegroundColor Green
Write-Host 'Instant Meshes 2026 CLI instalado y SHA-256 verificado.' -ForegroundColor Green
Write-Host 'Inicia el motor con tools\start_technology_service.bat.'
Write-Host 'QuadriFlow y Blender/Rigify se detectan si están instalados y configurados.'
Write-Warning 'Instant Meshes 2026 distribuye binarios nativos sin firma; se verificó el hash publicado por su release antes de extraer.'
