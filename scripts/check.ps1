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
        "demo.js",
        "tests/lightbox.test.js",
        "tests/demo.test.js",
        "tests/browser.browser.spec.js",
        "package.json",
        "package-lock.json",
        "playwright.config.js",
        "lighthouserc.json",
        "scripts/stage-site.js",
        "scripts/serve-site.js",
        "scripts/run-lighthouse.js",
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

    # 3. HTML, CSP, markers, srcset, fragments, CSS, JS, and JSON-LD checks
    $html = Get-Content -LiteralPath "index.html" -Raw -Encoding UTF8
    if ($html -notmatch '<!DOCTYPE html>') { Write-Host "HTML CHECK FAILED: Missing <!DOCTYPE html>" -ForegroundColor Red; $failed = $true }
    if ($html -notmatch '<title>.+</title>') { Write-Host "HTML CHECK FAILED: Missing <title>" -ForegroundColor Red; $failed = $true }
    if ($html -notmatch 'http-equiv="Content-Security-Policy"') { Write-Host "HTML CHECK FAILED: Missing CSP meta tag" -ForegroundColor Red; $failed = $true }

    $requiredMarkers = @(
        'property="og:title"',
        'property="og:url"',
        'property="og:image"',
        "assets/favicon.svg",
        "lightbox.js",
        "demo.js",
        "assets/preview-desktop.png",
        "assets/preview-mobile.png",
        "assets/preview-accounts-chart.png",
        "https://forms.gle/PHrUYbfrosTAbpxo6",
        "https://forms.gle/vdR97GX9CD3QaHzs8",
        "https://buy.polar.sh/polar_cl_bwYpQ33R8oXPeBTTucxOPu89JWk9CZ1UDfz8V0kAQoZ"
    )
    foreach ($marker in $requiredMarkers) {
        if (-not $html.Contains($marker)) {
            Write-Host "HTML CHECK FAILED: Missing expected marker: $marker" -ForegroundColor Red
            $failed = $true
        }
    }

    $htmlNoComments = [regex]::Replace($html, '<!--[\s\S]*?-->', '')
    $htmlForTags = [regex]::Replace($htmlNoComments, '(?is)(<script\b[^>]*>)[\s\S]*?(</script>)', '$1$2')

    $visibleHtml = [regex]::Replace($htmlNoComments, '(?is)<head\b[^>]*>[\s\S]*?</head>', '')
    $visibleHtml = [regex]::Replace($visibleHtml, '(?is)<script\b[^>]*>[\s\S]*?</script>', '')
    $visibleHtml = [regex]::Replace($visibleHtml, '(?is)<style\b[^>]*>[\s\S]*?</style>', '')
    $visibleText = [regex]::Replace($visibleHtml, '<[^>]+>', ' ')
    $visibleText = [System.Net.WebUtility]::HtmlDecode($visibleText)

    $ctaHrefs = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    foreach ($aMatch in [regex]::Matches($visibleHtml, '(?is)<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|''([^'']*)'')[^>]*>')) {
        $hrefVal = if ($aMatch.Groups[1].Success) { $aMatch.Groups[1].Value } else { $aMatch.Groups[2].Value }
        if ($hrefVal) { [void]$ctaHrefs.Add($hrefVal) }
    }

    if ([regex]::IsMatch($htmlForTags, '(?is)<[a-z][^>]*\sstyle\s*=')) {
        Write-Host "HTML CSP CHECK FAILED: Inline style= attribute is not allowed" -ForegroundColor Red
        $failed = $true
    }
    if ([regex]::IsMatch($htmlForTags, '(?i)<style\b')) {
        Write-Host "HTML CSP CHECK FAILED: <style> tag is not allowed" -ForegroundColor Red
        $failed = $true
    }
    if ([regex]::IsMatch($htmlForTags, '(?is)<[a-z][^>]*\son[a-z][a-z0-9_-]*\s*=')) {
        Write-Host "HTML CSP CHECK FAILED: Inline on*= event handler is not allowed" -ForegroundColor Red
        $failed = $true
    }
    foreach ($scriptMatch in [regex]::Matches($htmlNoComments, '(?is)<script\b([^>]*)>([\s\S]*?)</script>')) {
        $attrs = $scriptMatch.Groups[1].Value
        $body = $scriptMatch.Groups[2].Value
        $scriptType = [regex]::Match($attrs, '(?i)\btype\s*=\s*(?:"([^"]*)"|''([^'']*)'')')
        $typeVal = if ($scriptType.Success) {
            if ($scriptType.Groups[1].Success) { $scriptType.Groups[1].Value } else { $scriptType.Groups[2].Value }
        } else {
            ""
        }
        $srcMatch = [regex]::Match($attrs, '(?i)\bsrc\s*=\s*(?:"([^"]*)"|''([^'']*)'')')
        $srcVal = if ($srcMatch.Success) {
            if ($srcMatch.Groups[1].Success) { $srcMatch.Groups[1].Value } else { $srcMatch.Groups[2].Value }
        } else {
            ""
        }
        $isLdJson = $typeVal.Trim().ToLowerInvariant() -eq "application/ld+json"
        if (-not $isLdJson -and ([string]::IsNullOrWhiteSpace($srcVal) -or -not [string]::IsNullOrWhiteSpace($body))) {
            Write-Host "HTML CSP CHECK FAILED: Non-JSON-LD <script> must have non-empty src and no inline body" -ForegroundColor Red
            $failed = $true
        }
    }

    $ids = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    $dupIds = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    foreach ($m in [regex]::Matches($htmlForTags, '\bid="([^"]+)"')) {
        $idVal = $m.Groups[1].Value
        if (-not $ids.Add($idVal)) {
            [void]$dupIds.Add($idVal)
        }
    }
    foreach ($dup in ($dupIds | Sort-Object)) {
        Write-Host "DUPLICATE HTML ID: $dup" -ForegroundColor Red
        $failed = $true
    }

    foreach ($m in [regex]::Matches($htmlForTags, '(?is)<img\b[^>]*>')) {
        $imgTag = $m.Value
        $idMatch = [regex]::Match($imgTag, '(?i)\bid\s*=\s*(?:"([^"]*)"|''([^'']*)'')')
        $imgId = if ($idMatch.Success) {
            if ($idMatch.Groups[1].Success) { $idMatch.Groups[1].Value } else { $idMatch.Groups[2].Value }
        } else {
            ""
        }
        if ($imgId -eq "lightbox-img") { continue }

        $altMatch = [regex]::Match($imgTag, '(?i)\balt\s*=\s*(?:"([^"]*)"|''([^'']*)'')')
        $altVal = if ($altMatch.Success) {
            if ($altMatch.Groups[1].Success) { $altMatch.Groups[1].Value } else { $altMatch.Groups[2].Value }
        } else {
            ""
        }
        if (-not $altMatch.Success -or [string]::IsNullOrWhiteSpace($altVal)) {
            $srcMatch = [regex]::Match($imgTag, '(?i)\bsrc\s*=\s*(?:"([^"]*)"|''([^'']*)'')')
            $imgSrc = if ($srcMatch.Success) {
                if ($srcMatch.Groups[1].Success) { $srcMatch.Groups[1].Value } else { $srcMatch.Groups[2].Value }
            } else {
                "<no src>"
            }
            Write-Host "MISSING OR EMPTY ALT ON <img>: $imgSrc" -ForegroundColor Red
            $failed = $true
        }
    }

    foreach ($m in [regex]::Matches($htmlForTags, '\b(?:href|src)="([^"]+)"')) {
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
    foreach ($m in [regex]::Matches($htmlForTags, '\bsrcset="([^"]+)"')) {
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

    $ldMatches = [regex]::Matches($htmlNoComments, '(?is)<script\b[^>]*\btype\s*=\s*(?:"application/ld\+json"|''application/ld\+json'')[^>]*>([\s\S]*?)</script>')
    if ($ldMatches.Count -eq 0) {
        Write-Host "JSON-LD MISSING" -ForegroundColor Red
        $failed = $true
    } else {
        $expectedOffers = @(
            "BDT|199|https://forms.gle/PHrUYbfrosTAbpxo6",
            "USD|3.99|https://buy.polar.sh/polar_cl_bwYpQ33R8oXPeBTTucxOPu89JWk9CZ1UDfz8V0kAQoZ"
        )
        $foundOffers = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
        foreach ($ldMatch in $ldMatches) {
            try {
                $ld = $ldMatch.Groups[1].Value | ConvertFrom-Json
                foreach ($offer in @($ld.offers)) {
                    if ($null -eq $offer) { continue }
                    $currency = [string]$offer.priceCurrency
                    $price = if ($null -eq $offer.price) { "" } else { [Convert]::ToString($offer.price, [System.Globalization.CultureInfo]::InvariantCulture) }
                    $url = [string]$offer.url
                    [void]$foundOffers.Add("$currency|$price|$url")
                    if (-not $price) {
                        Write-Host "JSON-LD OFFER MISSING PRICE: $url" -ForegroundColor Red
                        $failed = $true
                    } elseif (-not $visibleText.Contains($price)) {
                        Write-Host "JSON-LD OFFER PRICE NOT IN VISIBLE HTML: $price" -ForegroundColor Red
                        $failed = $true
                    }
                    if (-not $url) {
                        Write-Host "JSON-LD OFFER MISSING URL" -ForegroundColor Red
                        $failed = $true
                    } elseif (-not $ctaHrefs.Contains($url)) {
                        Write-Host "JSON-LD OFFER URL NOT IN <a href> CTA: $url" -ForegroundColor Red
                        $failed = $true
                    }
                }
            } catch {
                Write-Host "JSON-LD INVALID: $_" -ForegroundColor Red
                $failed = $true
            }
        }
        foreach ($expected in $expectedOffers) {
            if (-not $foundOffers.Contains($expected)) {
                Write-Host "JSON-LD OFFER MISSING OR MISMATCHED: $expected" -ForegroundColor Red
                $failed = $true
            }
        }
    }

    $css = Get-Content -LiteralPath "styles.css" -Raw -Encoding UTF8
    $cssNoComments = [regex]::Replace($css, '/\*[\s\S]*?\*/', '')
    foreach ($m in [regex]::Matches($cssNoComments, '(?i)url\(\s*[''"]?(?:https?:)?//[^)\s]*')) {
        Write-Host "CSS CSP CHECK FAILED (external url): $($m.Value)" -ForegroundColor Red
        $failed = $true
    }

    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if ($null -eq $nodeCmd) {
        Write-Host "WARNING: node not found; skipping JS syntax and behavior tests." -ForegroundColor Yellow
    } else {
        foreach ($jsFile in @("lightbox.js", "demo.js", "tests/lightbox.test.js", "tests/demo.test.js", "tests/browser.browser.spec.js", "playwright.config.js", "scripts/stage-site.js", "scripts/serve-site.js", "scripts/run-lighthouse.js")) {
            & $nodeCmd.Source --check $jsFile
            if ($LASTEXITCODE -ne 0) {
                Write-Host "JS SYNTAX CHECK FAILED: $jsFile" -ForegroundColor Red
                $failed = $true
            }
        }
        & $nodeCmd.Source --test
        if ($LASTEXITCODE -ne 0) {
            Write-Host "STOREFRONT UNIT TESTS FAILED" -ForegroundColor Red
            $failed = $true
        }
    }

    # 4. XML & robots.txt checks
    try {
        [xml]$sm = Get-Content -LiteralPath "sitemap.xml" -Raw -Encoding UTF8
        $urls = @($sm.urlset.url)
        $locs = @($urls | ForEach-Object { $_.loc })
        if ($locs -notcontains "https://lilbordyyy.github.io/Finance-HQ/") {
            Write-Host "SITEMAP MISSING CANONICAL LOC" -ForegroundColor Red
            $failed = $true
        }
        $lastmods = @($urls | ForEach-Object { $_.lastmod } | Where-Object { $null -ne $_ })
        foreach ($lm in $lastmods) {
            $lmText = ([string]$lm).Trim()
            if ($lmText -notmatch '^\d{4}-\d{2}-\d{2}$') {
                Write-Host "SITEMAP INVALID <lastmod>: $lmText" -ForegroundColor Red
                $failed = $true
            }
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
