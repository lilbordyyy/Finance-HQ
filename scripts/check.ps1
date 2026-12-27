# Local pre-push storefront checks (Windows PowerShell 5.1+)
# Mirrors .github/workflows/ci.yml without requiring Bash or Python.
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
$failed = $false

try {
    # 1. Required files
    $required = @(
        "index.html",
        "styles.css",
        "lightbox.js",
        "LICENSE",
        "README.md",
        "robots.txt",
        "sitemap.xml",
        ".gitattributes",
        "scripts/check.ps1",
        "assets/favicon.svg",
        "assets/preview-desktop.png",
        "assets/preview-desktop.webp",
        "assets/preview-mobile.png",
        "assets/preview-mobile.webp",
        "assets/preview-accounts-chart.png",
        "assets/preview-accounts-chart.webp"
    )
    foreach ($file in $required) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf) -or (Get-Item -LiteralPath $file).Length -eq 0) {
            Write-Host "MISSING OR EMPTY: $file" -ForegroundColor Red
            $failed = $true
        }
    }

    # 2. Privacy, rebrand & placeholder guards on tracked text files
    $tracked = git ls-files | Where-Object {
        $_ -ne ".github/workflows/ci.yml" -and
        $_ -ne "scripts/check.ps1" -and
        $_ -notmatch '\.(png|webp)$'
    }

    $privacyPatterns = @(
        @{ Label = "Bangladesh phone number"; Regex = '\b01[3-9][0-9]{8}\b|\+880'; CaseSensitive = $false },
        @{ Label = "Personal or academic email"; Regex = '@(gmail|yahoo|outlook|hotmail|icloud|proton|protonmail|live)\.com|@proton\.me|@[a-zA-Z0-9.-]+\.(edu|ac\.[a-zA-Z]{2})'; CaseSensitive = $false },
        @{ Label = "Possible real bKash TrxID"; Regex = 'trxid[:= ]+[a-z0-9]{8,14}'; CaseSensitive = $false },
        @{ Label = "Local machine path"; Regex = '[A-Za-z]:\\|/Users/'; CaseSensitive = $false },
        @{ Label = "Private Notion link"; Regex = 'notion\.so/|notion\.site/'; CaseSensitive = $false },
        @{ Label = "Bare 32-hex Notion page ID"; Regex = '(^|[^0-9a-fA-F])[0-9a-fA-F]{32}([^0-9a-fA-F]|$)'; CaseSensitive = $false },
        @{ Label = "Stale old brand reference"; Regex = 'taka[o]s'; CaseSensitive = $false },
        @{ Label = "Unresolved placeholder"; Regex = 'REPLACE[_]WITH_'; CaseSensitive = $true }
    )

    foreach ($p in $privacyPatterns) {
        $opts = [System.Text.RegularExpressions.RegexOptions]::Multiline
        if (-not $p.CaseSensitive) {
            $opts = $opts -bor [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
        }
        $p.Compiled = [regex]::new($p.Regex, $opts)
    }

    foreach ($file in $tracked) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { continue }
        $content = Get-Content -LiteralPath $file -Raw -Encoding UTF8
        if ([string]::IsNullOrEmpty($content)) { continue }
        $lines = $null
        foreach ($p in $privacyPatterns) {
            if (-not $p.Compiled.IsMatch($content)) { continue }
            if ($null -eq $lines) {
                $lines = $content -split "\r?\n"
            }
            for ($i = 0; $i -lt $lines.Count; $i++) {
                if ($p.Compiled.IsMatch($lines[$i])) {
                    Write-Host "GUARD FAILED [$($p.Label)] $($file):$($i + 1)" -ForegroundColor Red
                    $failed = $true
                }
            }
        }
    }

    # 3. HTML, CSP, srcset, fragments, and JSON-LD checks
    $html = Get-Content -LiteralPath "index.html" -Raw -Encoding UTF8
    if ($html -notmatch '<!DOCTYPE html>') { Write-Host "HTML CHECK FAILED: Missing <!DOCTYPE html>" -ForegroundColor Red; $failed = $true }
    if ($html -notmatch '<title>.+</title>') { Write-Host "HTML CHECK FAILED: Missing <title>" -ForegroundColor Red; $failed = $true }
    if ($html -notmatch 'http-equiv="Content-Security-Policy"') { Write-Host "HTML CHECK FAILED: Missing CSP meta tag" -ForegroundColor Red; $failed = $true }

    $ids = [System.Collections.Generic.HashSet[string]]::new()
    foreach ($m in [regex]::Matches($html, '\bid="([^"]+)"')) { [void]$ids.Add($m.Groups[1].Value) }

    foreach ($m in [regex]::Matches($html, '\b(?:href|src)="([^"]+)"')) {
        $val = $m.Groups[1].Value
        if ($val.StartsWith("#")) {
            $frag = $val.Substring(1)
            if ($frag -and -not $ids.Contains($frag)) {
                Write-Host "BROKEN FRAGMENT: $val" -ForegroundColor Red
                $failed = $true
            }
        } elseif ($val -notmatch '^(https?://|mailto:)') {
            $clean = ($val -split '[#?]')[0]
            if ($clean -and -not (Test-Path -LiteralPath $clean -PathType Leaf)) {
                Write-Host "BROKEN LOCAL REF: $val" -ForegroundColor Red
                $failed = $true
            }
        }
    }

    $srcsets = [System.Collections.Generic.HashSet[string]]::new()
    foreach ($m in [regex]::Matches($html, '\bsrcset="([^"]+)"')) {
        foreach ($cand in ($m.Groups[1].Value -split ',')) {
            $url = ($cand.Trim() -split '\s+')[0]
            if ($url) {
                [void]$srcsets.Add($url)
                if ($url -notmatch '^https?://' -and -not (Test-Path -LiteralPath $url -PathType Leaf)) {
                    Write-Host "BROKEN SRCSET: $url" -ForegroundColor Red
                    $failed = $true
                }
            }
        }
    }
    foreach ($webp in @("assets/preview-desktop.webp", "assets/preview-mobile.webp", "assets/preview-accounts-chart.webp")) {
        if (-not $srcsets.Contains($webp)) {
            Write-Host "UNREFERENCED WEBP: $webp" -ForegroundColor Red
            $failed = $true
        }
    }

    $ldMatch = [regex]::Match($html, '<script type="application/ld\+json">([\s\S]*?)</script>')
    if (-not $ldMatch.Success) {
        Write-Host "JSON-LD MISSING" -ForegroundColor Red
        $failed = $true
    } else {
        try {
            $ld = $ldMatch.Groups[1].Value | ConvertFrom-Json
            foreach ($offer in $ld.offers) {
                if ($html -notmatch [regex]::Escape([string]$offer.price) -or $html -notmatch [regex]::Escape([string]$offer.url)) {
                    Write-Host "JSON-LD OFFER MISMATCH: $($offer.price) / $($offer.url)" -ForegroundColor Red
                    $failed = $true
                }
            }
        } catch {
            Write-Host "JSON-LD INVALID: $_" -ForegroundColor Red
            $failed = $true
        }
    }

    # 4. XML & robots.txt checks
    try {
        [xml]$sm = Get-Content -LiteralPath "sitemap.xml" -Raw -Encoding UTF8
        $locs = @($sm.urlset.url.loc)
        if ($locs -notcontains "https://lilbordyyy.github.io/Finance-HQ/") {
            Write-Host "SITEMAP MISSING CANONICAL LOC" -ForegroundColor Red
            $failed = $true
        }
    } catch {
        Write-Host "SITEMAP XML INVALID: $_" -ForegroundColor Red
        $failed = $true
    }

    try {
        [void][xml](Get-Content -LiteralPath "assets/favicon.svg" -Raw -Encoding UTF8)
    } catch {
        Write-Host "FAVICON SVG XML INVALID: $_" -ForegroundColor Red
        $failed = $true
    }

    $robots = Get-Content -LiteralPath "robots.txt" -Raw -Encoding UTF8
    if ($robots -notmatch 'Sitemap: https://lilbordyyy\.github\.io/Finance-HQ/sitemap\.xml') {
        Write-Host "ROBOTS.TXT MISSING SITEMAP" -ForegroundColor Red
        $failed = $true
    }
}
finally {
    Pop-Location
}

if ($failed) {
    Write-Host "Storefront checks FAILED." -ForegroundColor Red
    exit 1
}
Write-Host "All local Finance HQ storefront checks passed." -ForegroundColor Green
