# Create GitHub Release for v1.0.0
# Requires: gh (GitHub CLI) installed and authenticated
# Usage: .\scripts\create-github-release.ps1

param(
    [string]$Repo = "sainalabidinst-afk/Enal-Trading-OS",
    [string]$Tag = "v1.0.0",
    [string]$Title = "v1.0.0 - First Stable Release",
    [string]$ChangelogFile = "CHANGELOG.md"
)

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Error "GitHub CLI (gh) is not installed. Please install it from https://cli.github.com/"
    exit 1
}

Write-Host "Creating GitHub Release..."
Write-Host "Repo: $Repo"
Write-Host "Tag: $Tag"
Write-Host "Title: $Title"
Write-Host ""

$changelog = Get-Content $ChangelogFile -Raw

gh release create $Tag `
  --repo $Repo `
  --title $Title `
  --notes $changelog `
  --latest

Write-Host "GitHub Release created successfully!"
Write-Host "View at: https://github.com/$Repo/releases/tag/$Tag"
