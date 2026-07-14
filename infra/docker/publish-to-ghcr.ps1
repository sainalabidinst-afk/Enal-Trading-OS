# Publish Docker images to GHCR
# Requires: docker login ghcr.io with a GitHub PAT token

param(
    [string]$GitHubUser = "sainalabidinst-afk",
    [string]$Version = "1.0.0",
    [string]$GitHubToken
)

if (-not $GitHubToken) {
    $GitHubToken = Read-Host "Enter your GitHub Personal Access Token (with write:packages scope)" -AsSecureString
    $GitHubToken = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($GitHubToken))
}

Write-Host "Logging in to GHCR..."
docker login ghcr.io -u $GitHubUser -p $GitHubToken

Write-Host "Tagging and pushing images..."

$images = @(
    "enaltrading-os-bff",
    "enaltrading-os-api",
    "enaltrading-os-market-engine"
)

foreach ($image in $images) {
    Write-Host "Publishing $image..."
    docker tag "${image}:${Version}" "ghcr.io/${GitHubUser}/${image}:${Version}"
    docker push "ghcr.io/${GitHubUser}/${image}:${Version}"
}

Write-Host "All images pushed to GHCR successfully!"
