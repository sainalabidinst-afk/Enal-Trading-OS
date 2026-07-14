$tsconfigs = Get-ChildItem -Recurse -Filter "tsconfig.json" | Where-Object { $_.FullName -notlike "*node_modules*" -and $_.FullName -notlike "*.pnpm*" }

foreach ($tsconfig in $tsconfigs) {
  $content = [System.IO.File]::ReadAllText($tsconfig.FullName)
  $bad = '",\n    "types": ["vitest", "node"]'
  $good = '",' + "`n" + '  "types": ["vitest", "node"]'
  if ($content.Contains($bad)) {
    $content = $content.Replace($bad, $good)
    [System.IO.File]::WriteAllText($tsconfig.FullName, $content)
    Write-Host "Fixed $($tsconfig.FullName)"
  }
}
