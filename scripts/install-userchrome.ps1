<#
.SYNOPSIS
Installs, updates, or uninstalls the firefox-auto-vertical-tab userChrome.css and
userContent.css rules into one or more Firefox profile directories.

.PARAMETER ProfilePath
Optional path to a specific Firefox profile directory. When omitted, the script
reads %APPDATA%\Mozilla\Firefox\profiles.ini to find the default profile(s).

.PARAMETER Uninstall
Removes the managed firefox-auto-vertical-tab CSS blocks from userChrome.css and
userContent.css without touching any other custom CSS rules.
#>
[CmdletBinding()]
param(
    [Parameter()]
    [string]$ProfilePath,

    [Parameter()]
    [switch]$Uninstall
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$BlockPattern = '(?s)/\*\s*BEGIN firefox-auto-vertical-tab\s*\*/.*?/\*\s*END firefox-auto-vertical-tab\s*\*/\r?\n?'
$Utf8NoBom = [System.Text.UTF8Encoding]::new($false)

function Resolve-FirefoxProfilePath {
    param(
        [Parameter(Mandatory)]
        [string]$BaseDir,
        [Parameter(Mandatory)]
        [string]$RawPath,
        [Parameter()]
        [bool]$IsRelative = $true
    )

    $normalized = $RawPath.Replace('/', '\')
    if ($IsRelative) {
        return [System.IO.Path]::GetFullPath((Join-Path $BaseDir $normalized))
    }

    return [System.IO.Path]::GetFullPath($normalized)
}

function Get-DefaultFirefoxProfiles {
    $firefoxRoot = Join-Path $env:APPDATA "Mozilla\Firefox"
    $profilesIni = Join-Path $firefoxRoot "profiles.ini"

    if (-not (Test-Path -LiteralPath $profilesIni -PathType Leaf)) {
        throw "Could not find Firefox profiles.ini at '$profilesIni'. Pass -ProfilePath explicitly."
    }

    $installDefaults = [System.Collections.Generic.List[string]]::new()
    $profileEntries = [System.Collections.Generic.List[hashtable]]::new()
    $currentSection = ""
    $currentProfile = $null

    foreach ($rawLine in [System.IO.File]::ReadAllLines($profilesIni)) {
        $line = $rawLine.Trim()
        if ($line -eq "" -or $line.StartsWith(";") -or $line.StartsWith("#")) {
            continue
        }

        if ($line -match '^\[(.+)\]$') {
            if ($null -ne $currentProfile) {
                $profileEntries.Add($currentProfile)
                $currentProfile = $null
            }
            $currentSection = $Matches[1]
            if ($currentSection -like "Profile*") {
                $currentProfile = @{
                    Name       = $currentSection
                    Path       = ""
                    IsRelative = $true
                    Default    = $false
                }
            }
            continue
        }

        $parts = $line -split '=', 2
        if ($parts.Count -ne 2) {
            continue
        }

        $key = $parts[0].Trim()
        $value = $parts[1].Trim()

        if ($currentSection -like "Install*" -and $key -eq "Default" -and $value -ne "") {
            $resolved = Resolve-FirefoxProfilePath -BaseDir $firefoxRoot -RawPath $value -IsRelative $true
            if ((Test-Path -LiteralPath $resolved -PathType Container) -and -not $installDefaults.Contains($resolved)) {
                $installDefaults.Add($resolved)
            }
        } elseif ($null -ne $currentProfile) {
            switch ($key) {
                "Path" { $currentProfile.Path = $value }
                "IsRelative" { $currentProfile.IsRelative = ($value -eq "1") }
                "Default" { $currentProfile.Default = ($value -eq "1") }
            }
        }
    }

    if ($null -ne $currentProfile) {
        $profileEntries.Add($currentProfile)
    }

    if ($installDefaults.Count -gt 0) {
        return @($installDefaults)
    }

    $defaultProfiles = [System.Collections.Generic.List[string]]::new()
    $allValidProfiles = [System.Collections.Generic.List[string]]::new()

    foreach ($entry in $profileEntries) {
        if ([string]::IsNullOrWhiteSpace($entry.Path)) {
            continue
        }

        $resolved = Resolve-FirefoxProfilePath -BaseDir $firefoxRoot -RawPath $entry.Path -IsRelative $entry.IsRelative
        if (-not (Test-Path -LiteralPath $resolved -PathType Container)) {
            continue
        }

        if (-not $allValidProfiles.Contains($resolved)) {
            $allValidProfiles.Add($resolved)
        }
        if ($entry.Default -and -not $defaultProfiles.Contains($resolved)) {
            $defaultProfiles.Add($resolved)
        }
    }

    if ($defaultProfiles.Count -gt 0) {
        return @($defaultProfiles)
    }

    if ($allValidProfiles.Count -eq 1) {
        return @($allValidProfiles)
    }

    throw "Could not uniquely determine the default Firefox profile from '$profilesIni'. Pass -ProfilePath explicitly."
}

function Test-UserChromePrefEnabled {
    param(
        [Parameter(Mandatory)]
        [string]$TargetProfilePath
    )

    $prefPattern = '(?m)^\s*user_pref\(\s*["'']toolkit\.legacyUserProfileCustomizations\.stylesheets["'']\s*,\s*true\s*\)\s*;'
    foreach ($prefFile in @("user.js", "prefs.js")) {
        $fullPath = Join-Path $TargetProfilePath $prefFile
        if (Test-Path -LiteralPath $fullPath -PathType Leaf) {
            $content = [System.IO.File]::ReadAllText($fullPath)
            if ($content -match $prefPattern) {
                return $true
            }
        }
    }

    return $false
}

$targetProfiles = if ([string]::IsNullOrWhiteSpace($ProfilePath)) {
    Get-DefaultFirefoxProfiles
} else {
    $resolvedCustom = [System.IO.Path]::GetFullPath($ProfilePath)
    if (-not (Test-Path -LiteralPath $resolvedCustom -PathType Container)) {
        throw "Profile directory does not exist: '$resolvedCustom'"
    }
    @($resolvedCustom)
}


$Targets = @(
    @{ FileName = "userChrome.css"; SnippetPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "userChrome\userChrome.css") },
    @{ FileName = "userContent.css"; SnippetPath = (Join-Path (Split-Path -Parent $PSScriptRoot) "userChrome\userContent.css") }
)

if (-not $Uninstall) {
    foreach ($target in $Targets) {
        if (-not (Test-Path -LiteralPath $target.SnippetPath -PathType Leaf)) {
            throw "Could not find stylesheet snippet at '$($target.SnippetPath)'"
        }
    }
}

function Uninstall-ManagedBlock {
    param([string]$File)

    if (-not (Test-Path -LiteralPath $File -PathType Leaf)) {
        Write-Host "No '$File' found; nothing to remove."
        return
    }

    $existing = [System.IO.File]::ReadAllText($File)
    if ($existing -notmatch $BlockPattern) {
        Write-Host "Managed block not present in '$File'; nothing to remove."
        return
    }

    $cleaned = [regex]::Replace($existing, $BlockPattern, "").TrimEnd("`r", "`n")
    if ([string]::IsNullOrWhiteSpace($cleaned)) {
        Remove-Item -LiteralPath $File
        Write-Host "Removed managed block and deleted empty '$File'."
    } else {
        [System.IO.File]::WriteAllText($File, ($cleaned + "`n"), $Utf8NoBom)
        Write-Host "Removed managed block from '$File' while preserving existing rules."
    }
}

function Install-ManagedBlock {
    param([string]$File, [string]$SnippetContent)

    if (Test-Path -LiteralPath $File -PathType Leaf) {
        $existing = [System.IO.File]::ReadAllText($File)
        if ($existing -match $BlockPattern) {
            $updated = [regex]::Replace(
                $existing,
                $BlockPattern,
                { param($match) $SnippetContent + "`n" }
            )
            [System.IO.File]::WriteAllText($File, $updated, $Utf8NoBom)
            Write-Host "Updated firefox-auto-vertical-tab rules in '$File'."
        } elseif ([string]::IsNullOrWhiteSpace($existing)) {
            [System.IO.File]::WriteAllText($File, ($SnippetContent + "`n"), $Utf8NoBom)
            Write-Host "Installed firefox-auto-vertical-tab rules into '$File'."
        } else {
            $updated = $existing.TrimEnd("`r", "`n") + "`n`n" + $SnippetContent + "`n"
            [System.IO.File]::WriteAllText($File, $updated, $Utf8NoBom)
            Write-Host "Appended firefox-auto-vertical-tab rules to '$File'."
        }
    } else {
        [System.IO.File]::WriteAllText($File, ($SnippetContent + "`n"), $Utf8NoBom)
        Write-Host "Created '$File' with firefox-auto-vertical-tab rules."
    }
}

foreach ($profileDir in $targetProfiles) {
    $chromeDir = Join-Path $profileDir "chrome"

    if ($Uninstall) {
        foreach ($target in $Targets) {
            Uninstall-ManagedBlock -File (Join-Path $chromeDir $target.FileName)
        }
        continue
    }

    if (-not (Test-Path -LiteralPath $chromeDir -PathType Container)) {
        New-Item -ItemType Directory -Path $chromeDir -Force | Out-Null
    }

    foreach ($target in $Targets) {
        $snippetContent = [System.IO.File]::ReadAllText($target.SnippetPath).Trim()
        Install-ManagedBlock -File (Join-Path $chromeDir $target.FileName) -SnippetContent $snippetContent
    }

    if (Test-UserChromePrefEnabled -TargetProfilePath $profileDir) {
        Write-Host "Verified: toolkit.legacyUserProfileCustomizations.stylesheets is enabled in '$profileDir'. Restart Firefox if it is currently running."
    } else {
        Write-Warning "toolkit.legacyUserProfileCustomizations.stylesheets does not appear to be set to true in '$profileDir'."
        Write-Host "Next steps:"
        Write-Host "  1. Open about:config in Firefox."
        Write-Host "  2. Set toolkit.legacyUserProfileCustomizations.stylesheets to true."
        Write-Host "  3. Restart Firefox completely."
    }
}
