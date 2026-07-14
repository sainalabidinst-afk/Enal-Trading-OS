const fs = require('fs');
const path = require('path');

const dirs = [
  'agents/analyst', 'agents/executive', 'agents/learning', 'agents/portfolio',
  'agents/researcher', 'agents/risk', 'agents/trader',
  'apps/api', 'apps/bff', 'apps/desktop', 'apps/docs', 'apps/mobile', 'apps/web',
  'engines/ai-engine', 'engines/analytics-engine', 'engines/automation-engine',
  'engines/execution-engine', 'engines/knowledge-engine', 'engines/market-engine',
  'engines/memory-engine', 'engines/orchestrator-engine', 'engines/portfolio-engine',
  'engines/risk-engine',
  'packages/auth', 'packages/config', 'packages/database', 'packages/logger',
  'packages/observability', 'packages/persistence', 'packages/sdk', 'packages/testing',
  'packages/types', 'packages/ui', 'packages/utils',
  'services/broker', 'services/macro', 'services/market-data', 'services/news',
  'services/notification', 'services/sentiment'
];

const baseConfig = {
  compilerOptions: {
    target: "ES2022",
    lib: ["ES2022"],
    module: "ESNext",
    moduleResolution: "bundler",
    strict: true,
    noEmit: true,
    esModuleInterop: true,
    skipLibCheck: true,
    forceConsistentCasingInFileNames: true,
    resolveJsonModule: true,
    isolatedModules: true,
    baseUrl: ".",
    types: ["vitest", "node"]
  },
  include: ["src/**/*"],
  exclude: ["node_modules", "dist"]
};

for (const dir of dirs) {
  const tsconfigPath = path.join(dir, 'tsconfig.json');
  fs.writeFileSync(tsconfigPath, JSON.stringify(baseConfig, null, 2) + '\n');
  console.log(`Wrote ${tsconfigPath}`);
}

// Fix root tsconfig
const rootTsconfig = 'tsconfig.json';
if (fs.existsSync(rootTsconfig)) {
  let content = fs.readFileSync(rootTsconfig, 'utf8');
  // Remove broken types line if present
  content = content.replace(/"types":\s*\["vitest",\s*"node"\]\s*/g, '');
  let config;
  try {
    config = JSON.parse(content);
  } catch (e) {
    console.error(`Failed to parse root tsconfig: ${e.message}`);
    process.exit(1);
  }
  config.compilerOptions = config.compilerOptions || {};
  config.compilerOptions.types = ["vitest", "node"];
  fs.writeFileSync(rootTsconfig, JSON.stringify(config, null, 2) + '\n');
  console.log(`Fixed ${rootTsconfig}`);
}
