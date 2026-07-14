#!/bin/bash
# Publish Docker images to GHCR
# Requires: docker login ghcr.io with a GitHub PAT token

set -e

GITHUB_USER="sainalabidinst-afk"
VERSION="1.0.0"

echo "Logging in to GHCR..."
echo "Please enter your GitHub Personal Access Token (with write:packages scope)"
docker login ghcr.io -u "$GITHUB_USER" -p "$GITHUB_TOKEN"

echo "Tagging and pushing images..."

# BFF
docker tag enaltrading-os-bff:${VERSION} ghcr.io/${GITHUB_USER}/enaltrading-os-bff:${VERSION}
docker push ghcr.io/${GITHUB_USER}/enaltrading-os-bff:${VERSION}

# API
docker tag enaltrading-os-api:${VERSION} ghcr.io/${GITHUB_USER}/enaltrading-os-api:${VERSION}
docker push ghcr.io/${GITHUB_USER}/enaltrading-os-api:${VERSION}

# Market Engine
docker tag enaltrading-os-market-engine:${VERSION} ghcr.io/${GITHUB_USER}/enaltrading-os-market-engine:${VERSION}
docker push ghcr.io/${GITHUB_USER}/enaltrading-os-market-engine:${VERSION}

echo "All images pushed to GHCR successfully!"
