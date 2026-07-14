#!/bin/bash
# Publish Helm chart to GitHub Pages or chart repository
# Requires: helm, gh (GitHub CLI) installed and authenticated

set -e

CHART_DIR="infra/helm/enaltrading-os"
CHART_VERSION="1.0.0"
APP_VERSION="1.0.0"

echo "Packaging Helm chart..."
helm package $CHART_DIR --version $CHART_VERSION --app-version $APP_VERSION

CHART_PACKAGE="enaltrading-os-${CHART_VERSION}.tgz"

echo "Publishing to GitHub Pages (gh-pages branch)..."
gh release create v${CHART_VERSION} $CHART_PACKAGE --repo sainalabidinst-afk/Enal-Trading-OS --title "v${CHART_VERSION}" --notes "Helm chart for Enal Trading OS v${CHART_VERSION}"

echo "Chart published successfully!"
