#!/bin/bash
set -euo pipefail

DATABASE_URL="${DATABASE_URL:-postgres://enaltrading:enaltrading@localhost:5432/enaltrading}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"

mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/backup_${TIMESTAMP}.sql"

echo "Starting database backup..."
echo "Target: $DATABASE_URL"
echo "Output: $BACKUP_FILE"

pg_dump --clean --if-exists --verbose "$DATABASE_URL" > "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "Backup completed: $BACKUP_FILE"
    echo "Verifying backup integrity..."
    if grep -q "CREATE TABLE" "$BACKUP_FILE"; then
        echo "Backup verification: PASSED"
        echo "$BACKUP_FILE"
    else
        echo "Backup verification: FAILED (no CREATE statements found)"
        rm -f "$BACKUP_FILE"
        exit 1
    fi
else
    echo "Backup failed"
    rm -f "$BACKUP_FILE"
    exit 1
fi