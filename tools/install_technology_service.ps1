$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
py -3 -m pip install --upgrade pip
py -3 -m pip install -r requirements-technology.txt
Write-Host 'DinoLabTech instalado. Inicia con tools\\start_technology_service.bat.' -ForegroundColor Green
Write-Host 'Configura DINOLAB_QUADRIFLOW y DINOLAB_INSTANTMESHES si tienes esos ejecutables.'
