# Enal Trading OS v1.0.0 - Publishing Guide

This document describes how to publish Docker images, Helm charts, and create the GitHub Release for Enal Trading OS v1.0.0.

## Prerequisites

1. **Docker Hub / GHCR Account**: You need a GitHub account with write access to `sainalabidinst-afk/Enal-Trading-OS`
2. **GitHub Personal Access Token (PAT)**: Create a PAT with `write:packages` and `repo` scopes
3. **GitHub CLI (gh)**: Install from https://cli.github.com/ and authenticate with `gh auth login`
4. **Helm**: Install from https://helm.sh/docs/intro/install/

## 1. Publish Docker Images to GHCR

```powershell
# Login to GHCR
docker login ghcr.io -u sainalabidinst-afk

# When prompted for password, enter your GitHub PAT

# Run the publish script
.\infra\docker\publish-to-ghcr.ps1 -GitHubUser "sainalabidinst-afk" -Version "1.0.0"
```

Or manually:
```powershell
# Tag and push each image
docker tag enaltrading-os-bff:1.0.0 ghcr.io/sainalabidinst-afk/enaltrading-os-bff:1.0.0
docker push ghcr.io/sainalabidinst-afk/enaltrading-os-bff:1.0.0

docker tag enaltrading-os-api:1.0.0 ghcr.io/sainalabidinst-afk/enaltrading-os-api:1.0.0
docker push ghcr.io/sainalabidinst-afk/enaltrading-os-api:1.0.0

docker tag enaltrading-os-market-engine:1.0.0 ghcr.io/sainalabidinst-afk/enaltrading-os-market-engine:1.0.0
docker push ghcr.io/sainalabidinst-afk/enaltrading-os-market-engine:1.0.0
```

## 2. Publish Helm Chart

```powershell
# Package the chart
helm package infra/helm/enaltrading-os --version 1.0.0 --app-version 1.0.0

# Publish to GitHub Releases
.\infra\helm\publish-chart.ps1 -ChartVersion "1.0.0" -AppVersion "1.0.0"
```

Or manually:
```powershell
helm package infra/helm/enaltrading-os --version 1.0.0 --app-version 1.0.0
gh release create v1.0.0 enaltrading-os-1.0.0.tgz --repo sainalabidinst-afk/Enal-Trading-OS --title "v1.0.0" --notes "Helm chart for Enal Trading OS v1.0.0"
```

## 3. Create GitHub Release

```powershell
# Create GitHub Release with CHANGELOG
.\scripts\create-github-release.ps1 -Repo "sainalabidinst-afk/Enal-Trading-OS" -Tag "v1.0.0" -Title "v1.0.0 - First Stable Release"
```

Or manually via GitHub CLI:
```powershell
gh release create v1.0.0 --repo sainalabidinst-afk/Enal-Trading-OS --title "v1.0.0 - First Stable Release" --notes-file CHANGELOG.md --latest
```

## 4. Verify Deployment

After publishing, verify the images are available:
```powershell
# Check GHCR packages
gh package list --repo sainalabidinst-afk/Enal-Trading-OS

# Test pull
docker pull ghcr.io/sainalabidinst-afk/enaltrading-os-bff:1.0.0
```

## Local Docker Test

To test locally without publishing:
```powershell
# Start infrastructure
pnpm db:up

# Run a specific service
docker compose -f infra/docker/docker-compose.yml up bff

# Or run individual images
docker run -p 3000:3000 enaltrading-os-bff:1.0.0
```

## Notes

- Docker images are built locally and tagged as `enaltrading-os-*:1.0.0`
- BFF is the main entry point for the web application
- Market Engine is verified working in Docker
- API Gateway has a pre-existing issue with engine route imports in tsx runtime; use BFF instead
- All images are based on `node:20-alpine` with pnpm workspace support
