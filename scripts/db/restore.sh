#!/bin/bash
set -euo pipefail

BACKUP_FILE="${1:-}"
DATABASE_URL="${DATABASE_URL:-postgres://enaltrading:enaltrading@localhost:5432/enaltrading}"

if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
    echo "Usage: $0 <backup-file>"
    echo "Error: Backup file not found: $BACKUP_FILE"
    exit 1
fi

echo "Starting database restore..."
echo "Source: $BACKUP_FILE"
echo "Target: $DATABASE_URL"

psql --quiet --dbname "$DATABASE_URL" < "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "Restore completed successfully"
else
    echo "Restore failed"
    exit 1
fi