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

for (const dir of dirs) {
  const tsconfigPath = path.join(dir, 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) continue;
  
  let content = fs.readFileSync(tsconfigPath, 'utf8');
  
  // Remove incorrectly placed types at top level
  content = content.replace(/\n\s*"types":\s*\["vitest",\s*"node"\]/g, '');
  
  // Parse JSON
  let config;
  try {
    config = JSON.parse(content);
  } catch (e) {
    console.error(`Failed to parse ${tsconfigPath}: ${e.message}`);
    continue;
  }
  
  // Add types to compilerOptions
  config.compilerOptions = config.compilerOptions || {};
  config.compilerOptions.types = ["vitest", "node"];
  
  // Write back with proper formatting
  fs.writeFileSync(tsconfigPath, JSON.stringify(config, null, 2) + '\n');
  console.log(`Fixed ${tsconfigPath}`);
}

// Fix root tsconfig
const rootTsconfig = 'tsconfig.json';
if (fs.existsSync(rootTsconfig)) {
  let content = fs.readFileSync(rootTsconfig, 'utf8');
  content = content.replace(/\n\s*"types":\s*\["vitest",\s*"node"\]/g, '');
  let config = JSON.parse(content);
  config.compilerOptions = config.compilerOptions || {};
  config.compilerOptions.types = ["vitest", "node"];
  fs.writeFileSync(rootTsconfig, JSON.stringify(config, null, 2) + '\n');
  console.log(`Fixed ${rootTsconfig}`);
}
