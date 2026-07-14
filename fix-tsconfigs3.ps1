$tsconfigs = Get-ChildItem -Recurse -Filter "tsconfig.json" | Where-Object { $_.FullName -notlike "*node_modules*" -and $_.FullName -notlike "*.pnpm*" }

foreach ($tsconfig in $tsconfigs) {
  $content = [System.IO.File]::ReadAllText($tsconfig.FullName)
  
  # Remove the incorrectly placed types line
  $content = $content -replace '`n\s*"types": \["vitest", "node"\]', ''
  
  # Add types inside compilerOptions if not present
  if ($content -notmatch '"types": \["vitest", "node"\]') {
    $content = $content -replace '("exclude": \["node_modules", "dist"\])', "`$1,`n    ""types"": [""vitest"", ""node""]"
  }
  
  [System.IO.File]::WriteAllText($tsconfig.FullName, $content)
  Write-Host "Fixed $($tsconfig.FullName)"
}
