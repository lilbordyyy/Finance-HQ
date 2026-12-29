# Local storefront checks (Windows PowerShell 5.1+)
$ErrorActionPreference = "Stop"

function Invoke-Native {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter()][string[]]$Arguments = @(),
        [Parameter()][switch]$CaptureOutput
    )
    $prevPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        if ($CaptureOutput) {
            $output = & $FilePath @Arguments
            return [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = @($output) }
        }
        & $FilePath @Arguments 2>&1 | Out-Host
        return [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = @() }
    }
    finally {
        $ErrorActionPreference = $prevPreference
    }
}

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $repoRoot
try {
    # 1. Privacy, rebrand & placeholder guards on tracked + untracked repo text files
    $trackedResult = Invoke-Native -FilePath "git" -Arguments @("ls-files") -CaptureOutput
    if ($trackedResult.ExitCode -ne 0) {
        throw "git ls-files failed with exit code $($trackedResult.ExitCode)."
    }
    $untrackedResult = Invoke-Native -FilePath "git" -Arguments @("ls-files", "--others", "--exclude-standard") -CaptureOutput
    if ($untrackedResult.ExitCode -ne 0) {
        throw "git ls-files --others failed with exit code $($untrackedResult.ExitCode)."
    }

    $scanFiles = @($trackedResult.Output + $untrackedResult.Output | Where-Object {
        -not [string]::IsNullOrWhiteSpace($_) -and
        $_ -ne ".github/workflows/ci.yml" -and
        $_ -ne "scripts/check.ps1" -and
        $_ -notmatch '\.(png|webp)$'
    } | Sort-Object -Unique)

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
    foreach ($pattern in $privacyPatterns) {
        $options = [System.Text.RegularExpressions.RegexOptions]::Multiline
        if (-not $pattern.CaseSensitive) {
            $options = $options -bor [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
        }
        $pattern.Compiled = [regex]::new($pattern.Regex, $options)
    }

    foreach ($file in $scanFiles) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { continue }
        $content = Get-Content -LiteralPath $file -Raw -Encoding UTF8
        if ([string]::IsNullOrEmpty($content)) { continue }
        $lines = $null
        foreach ($pattern in $privacyPatterns) {
            if (-not $pattern.Compiled.IsMatch($content)) { continue }
            if ($null -eq $lines) {
                $lines = $content -split "\r?\n"
            }
            for ($index = 0; $index -lt $lines.Count; $index++) {
                if ($pattern.Compiled.IsMatch($lines[$index])) {
                    Write-Host "GUARD FAILED [$($pattern.Label)] ${file}:$($index + 1)" -ForegroundColor Red
                    throw "Privacy, rebrand, or placeholder guard failed."
                }
            }
        }
    }
    Write-Host "Privacy, rebrand, and placeholder guards passed (0 hits across $($scanFiles.Count) files)."

    # 2. Delegate JS syntax, generated-HTML drift, unified HTML/SEO/CSP/XML verification, and unit tests to Node
    $nodeCmd = Get-Command -Name node -ErrorAction SilentlyContinue
    if ($null -eq $nodeCmd) {
        throw "Node.js is required for storefront checks."
    }

    $jsTracked = Invoke-Native -FilePath "git" -Arguments @("ls-files", "*.js") -CaptureOutput
    if ($jsTracked.ExitCode -ne 0) { throw "git ls-files *.js failed with exit code $($jsTracked.ExitCode)." }
    $jsUntracked = Invoke-Native -FilePath "git" -Arguments @("ls-files", "--others", "--exclude-standard", "*.js") -CaptureOutput
    if ($jsUntracked.ExitCode -ne 0) { throw "git ls-files --others *.js failed with exit code $($jsUntracked.ExitCode)." }

    $jsFiles = @($jsTracked.Output + $jsUntracked.Output | Where-Object {
        -not [string]::IsNullOrWhiteSpace($_) -and (Test-Path -LiteralPath $_ -PathType Leaf)
    } | Sort-Object -Unique)

    foreach ($jsFile in $jsFiles) {
        $syntax = Invoke-Native -FilePath $nodeCmd.Source -Arguments @("--check", $jsFile)
        if ($syntax.ExitCode -ne 0) {
            throw "JavaScript syntax check failed for $jsFile with exit code $($syntax.ExitCode)."
        }
    }
    Write-Host "JavaScript syntax checks passed for $($jsFiles.Count) files."

    $buildCheck = Invoke-Native -FilePath $nodeCmd.Source -Arguments @("scripts/build-site.js", "--check")
    if ($buildCheck.ExitCode -ne 0) {
        throw "Generated page drift check failed with exit code $($buildCheck.ExitCode)."
    }

    $verify = Invoke-Native -FilePath $nodeCmd.Source -Arguments @("scripts/verify-site.js")
    if ($verify.ExitCode -ne 0) {
        throw "Storefront verification failed with exit code $($verify.ExitCode)."
    }

    $tests = Invoke-Native -FilePath $nodeCmd.Source -Arguments @("--test")
    if ($tests.ExitCode -ne 0) {
        throw "Node tests failed with exit code $($tests.ExitCode)."
    }

    Write-Host "All local Finance HQ storefront checks passed." -ForegroundColor Green
}
finally {
    Pop-Location
}
