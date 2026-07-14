$tsconfigs = Get-ChildItem -Recurse -Filter "tsconfig.json" | Where-Object { $_.FullName -notlike "*node_modules*" -and $_.FullName -notlike "*.pnpm*" }

foreach ($tsconfig in $tsconfigs) {
  $lines = [System.IO.File]::ReadAllLines($tsconfig.FullName)
  $fixed = @()
  foreach ($line in $lines) {
    if ($line -match '\\n') {
      $line = $line -replace '\\n', "`n"
    }
    $fixed += $line
  }
  [System.IO.File]::WriteAllLines($tsconfig.FullName, $fixed)
  Write-Host "Fixed $($tsconfig.FullName)"
}
