# Publish Helm chart to GitHub Pages or chart repository
# Requires: helm, gh (GitHub CLI) installed and authenticated

param(
    [string]$ChartDir = "infra/helm/enaltrading-os",
    [string]$ChartVersion = "1.0.0",
    [string]$AppVersion = "1.0.0"
)

Write-Host "Packaging Helm chart..."
helm package $ChartDir --version $ChartVersion --app-version $AppVersion

$chartPackage = "enaltrading-os-${ChartVersion}.tgz"

Write-Host "Publishing to GitHub Pages (gh-pages branch)..."
gh release create v${ChartVersion} $chartPackage --repo sainalabidinst-afk/Enal-Trading-OS --title "v${ChartVersion}" --notes "Helm chart for Enal Trading OS v${ChartVersion}"

Write-Host "Chart published successfully!"
