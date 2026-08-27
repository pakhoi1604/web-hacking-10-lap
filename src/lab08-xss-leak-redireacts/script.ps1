# lab08-xss-leak-redireacts Windows launcher (PowerShell 5.1+). Docker lifecycle only; exploit/grading stay in script.sh (bash/WSL).
param([string]$Command = 'help')
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$global:LASTEXITCODE = 0
Set-Location $PSScriptRoot
$GuiUrl = 'http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote'

function Show-GuiUrl {
  Write-Host "GUI: $GuiUrl"
}

function Show-Usage {
  Write-Host 'Usage: pwsh -File script.ps1 <up|down|reset|logs|config|secure>'
  Write-Host '  Exploit/grading commands (test, regression, cp*, ...) live in script.sh (bash/WSL).'
  Write-Host "  GUI: $GuiUrl"
}

switch ($Command) {
  'up'     { docker compose up -d --build; if ($LASTEXITCODE -eq 0) { Show-GuiUrl } }
  'down'   { docker compose down --remove-orphans }
  'reset'  { docker compose down -v --remove-orphans; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; docker compose up -d --build; if ($LASTEXITCODE -eq 0) { Show-GuiUrl } }
  'logs'   { docker compose logs -f }
  'config' { docker compose config }
  'secure' { docker compose down --remove-orphans *> $null; $global:LASTEXITCODE = 0; docker compose -f docker-compose.yml -f docker-compose.secure.yml up -d --build; if ($LASTEXITCODE -eq 0) { Show-GuiUrl } }
  default  { Show-Usage; exit 64 }
}
exit $LASTEXITCODE
