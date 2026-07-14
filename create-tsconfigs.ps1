$packages = @(
  "agents\analyst",
  "agents\executive",
  "agents\learning",
  "agents\portfolio",
  "agents\researcher",
  "agents\risk",
  "agents\trader",
  "apps\api",
  "apps\bff",
  "apps\desktop",
  "apps\docs",
  "apps\mobile",
  "apps\web",
  "engines\ai-engine",
  "engines\analytics-engine",
  "engines\automation-engine",
  "engines\execution-engine",
  "engines\knowledge-engine",
  "engines\memory-engine",
  "engines\orchestrator-engine",
  "engines\portfolio-engine",
  "engines\risk-engine",
  "services\broker",
  "services\macro",
  "services\market-data",
  "services\news",
  "services\notification",
  "services\sentiment"
)

$tsconfigContent = @'
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "baseUrl": "."
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
'@

foreach ($pkg in $packages) {
  $tsconfigPath = Join-Path $pkg "tsconfig.json"
  if (-not (Test-Path $tsconfigPath)) {
    Set-Content -Path $tsconfigPath -Value $tsconfigContent -Encoding UTF8
    Write-Host "Created $tsconfigPath"
  }
}
