$BACKUP_FILE = $args[0]
if (-not $BACKUP_DIR -and (Test-Path $BACKUP_FILE)) {
    Write-Host "Usage: .\restore.ps1 <backup-file>"
    exit 1
}

$DATABASE_URL = $env:DATABASE_URL
if (-not $DATABASE_URL) {
    $DATABASE_URL = "postgres://enaltrading:enaltrading@localhost:5432/enaltrading"
}

Write-Host "Starting database restore..."
Write-Host "Source: $BACKUP_FILE"
Write-Host "Target: $DATABASE_URL"

if (-not (Test-Path $BACKUP_FILE)) {
    Write-Host "Error: Backup file not found: $BACKUP_FILE"
    exit 1
}

& psql --quiet --dbname $DATABASE_URL < $BACKUP_FILE

if ($LASTEXITCODE -eq 0) {
    Write-Host "Restore completed successfully"
} else {
    Write-Host "Restore failed"
    exit 1
}