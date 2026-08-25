param(
    [Parameter(Position = 0)]
    [ValidateSet("up", "down", "reset", "logs", "config", "secure", "help")]
    [string]$Command = "help"
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Invoke-Docker([string[]]$Arguments) {
    & docker @Arguments
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Get-LabConfiguration {
    $Values = @{
        LAB_ID = "lab00-template"
        LAB_PORT = "8080"
    }

    if (Test-Path -LiteralPath ".env") {
        foreach ($RawLine in Get-Content -LiteralPath ".env") {
            $Line = $RawLine.Trim()
            if ($Line.Length -eq 0 -or $Line.StartsWith("#")) { continue }

            $Separator = $Line.IndexOf("=")
            if ($Separator -lt 0) { throw "invalid .env assignment" }
            $Key = $Line.Substring(0, $Separator).Trim()
            $Value = $Line.Substring($Separator + 1).Trim()
            if ($Value.Length -ge 2) {
                $First = $Value.Substring(0, 1)
                $Last = $Value.Substring($Value.Length - 1, 1)
                if (($First -eq '"' -and $Last -eq '"') -or
                    ($First -eq "'" -and $Last -eq "'")) {
                    $Value = $Value.Substring(1, $Value.Length - 2)
                }
            }
            if ($Values.ContainsKey($Key)) { $Values[$Key] = $Value }
        }
    }

    foreach ($Key in @("LAB_ID", "LAB_PORT")) {
        $Override = [Environment]::GetEnvironmentVariable($Key, "Process")
        if ($null -ne $Override) { $Values[$Key] = $Override }
    }

    if ($Values.LAB_ID -cnotmatch '^[a-z0-9][a-z0-9_-]{0,62}$') {
        throw 'LAB_ID must match ^[a-z0-9][a-z0-9_-]{0,62}$'
    }
    $Port = 0
    if ($Values.LAB_PORT -notmatch '^[0-9]+$' -or
        -not [int]::TryParse($Values.LAB_PORT, [ref]$Port) -or
        $Port -lt 1024 -or $Port -gt 65535) {
        throw "LAB_PORT must be an integer between 1024 and 65535"
    }
    return $Values
}

if ($Command -ne "help") {
    try {
        $LabConfiguration = Get-LabConfiguration
        $Base = @("compose", "-p", $LabConfiguration.LAB_ID, "-f", "docker-compose.yml")
        $Secure = @(
            "compose", "-p", $LabConfiguration.LAB_ID,
            "-f", "docker-compose.yml", "-f", "docker-compose.secure.yml"
        )
    }
    catch {
        [Console]::Error.WriteLine("error: " + $_.Exception.Message)
        exit 64
    }
}

switch ($Command) {
    "up" { Invoke-Docker ($Base + @("up", "-d", "--build")) }
    "down" { Invoke-Docker ($Base + @("down", "--remove-orphans")) }
    "reset" {
        Invoke-Docker ($Base + @("down", "-v", "--remove-orphans"))
        Invoke-Docker ($Base + @("up", "-d", "--build"))
    }
    "logs" { Invoke-Docker ($Base + @("logs", "-f")) }
    "config" {
        Invoke-Docker ($Base + @("config"))
        Invoke-Docker ($Secure + @("config"))
    }
    "secure" {
        & docker @($Base + @("down", "--remove-orphans"))
        Invoke-Docker ($Secure + @("up", "-d", "--build"))
    }
    default {
        Write-Host "Usage: .\script.ps1 {up|down|reset|logs|config|secure}"
    }
}
