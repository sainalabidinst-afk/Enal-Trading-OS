$DATABASE_URL = $env:DATABASE_URL
if (-not $DATABASE_URL) {
    $DATABASE_URL = "postgres://enaltrading:enaltrading@localhost:5432/enaltrading"
}

$BACKUP_DIR = $env:BACKUP_DIR
if (-not $BACKUP_DIR) {
    $BACKUP_DIR = "./backups"
}

$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE = Join-Path $BACKUP_DIR "backup_$TIMESTAMP.sql"

Write-Host "Starting database backup..."
Write-Host "Target: $DATABASE_URL"
Write-Host "Output: $BACKUP_FILE"

Copy-Item -Path $env:PGPASSFILE -Destination $env:USERPROFILE/.pgpass -ErrorAction SilentlyContinue

& pg_dump --clean --if-exists --verbose $DATABASE_URL > $BACKUP_FILE

if ($LASTEXITCODE -eq 0) {
    Write-Host "Backup completed: $BACKUP_FILE"
    Write-Host "Verifying backup integrity..."
    
    $content = Get-Content $BACKUP_FILE -Raw
    if ($content -match "CREATE TABLE") {
        Write-Host "Backup verification: PASSED"
        Write-Host $BACKUP_FILE
    } else {
        Write-Host "Backup verification: FAILED (no CREATE statements found)"
        Remove-Item -Path $BACKUP_FILE -Force
        exit 1
    }
} else {
    Write-Host "Backup failed"
    Remove-Item -Path $BACKUP_FILE -Force -ErrorAction SilentlyContinue
    exit 1
}