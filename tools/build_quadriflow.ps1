$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$src = Join-Path $PSScriptRoot 'engines\QuadriFlow-src'
$build = Join-Path $PSScriptRoot 'engines\QuadriFlow-build'

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Se requiere Git.' }
if (-not (Get-Command cmake -ErrorAction SilentlyContinue)) { throw 'Se requiere CMake.' }
if (-not (Get-Command cl -ErrorAction SilentlyContinue)) { throw 'Abre Developer PowerShell for Visual Studio 2022 con C++ Build Tools instalados.' }

if (-not (Test-Path $src)) {
    git clone --recursive https://github.com/hjwdzh/QuadriFlow.git $src
} else {
    git -C $src submodule update --init --recursive
}
cmake -S $src -B $build -DCMAKE_BUILD_TYPE=Release -DBUILD_FREE_LICENSE=ON
cmake --build $build --config Release --parallel
$exe = Get-ChildItem -Path $build -Filter 'quadriflow.exe' -Recurse | Select-Object -First 1
if (-not $exe) { throw 'La compilación terminó sin encontrar quadriflow.exe.' }
[Environment]::SetEnvironmentVariable('DINOLAB_QUADRIFLOW', $exe.FullName, 'User')
$env:DINOLAB_QUADRIFLOW = $exe.FullName
Write-Host "QuadriFlow compilado e integrado: $($exe.FullName)" -ForegroundColor Green
