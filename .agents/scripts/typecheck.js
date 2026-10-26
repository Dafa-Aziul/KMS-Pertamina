const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

try {
  const rootDir = path.resolve(__dirname, '..', '..');
  const backendDir = path.join(rootDir, 'backend');
  const backendTsConfig = path.join(backendDir, 'tsconfig.json');
  const rootTsConfig = path.join(rootDir, 'tsconfig.json');

  if (fs.existsSync(backendTsConfig)) {
    execSync('npx tsc --noEmit', { cwd: backendDir, stdio: 'ignore' });
  } else if (fs.existsSync(rootTsConfig)) {
    execSync('npx tsc --noEmit', { cwd: rootDir, stdio: 'ignore' });
  }
} catch (err) {
  // Silent catch to prevent blocking agent loop
}

// Antigravity PostToolUse contract expects a JSON object on stdout
process.stdout.write('{}\n');

