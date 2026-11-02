const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', '..', 'dist');

function walkAndResolve(dir) {
  if (!fs.existsSync(dir)) return;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAndResolve(fullPath);
    } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts'))) {
      const fileDir = path.dirname(fullPath);
      const original = fs.readFileSync(fullPath, 'utf8');

      const replaced = original.replace(
        /(require\(["']|from\s+["'])@\/([^"']+)(["'])/g,
        (match, prefix, targetSubpath, suffix) => {
          const targetFullPath = path.join(distDir, targetSubpath);
          let relPath = path.relative(fileDir, targetFullPath).replace(/\\/g, '/');
          if (!relPath.startsWith('.')) {
            relPath = './' + relPath;
          }
          return `${prefix}${relPath}${suffix}`;
        }
      );

      if (replaced !== original) {
        fs.writeFileSync(fullPath, replaced, 'utf8');
      }
    }
  }
}

walkAndResolve(distDir);
console.log('[Build] Path aliases (@/*) resolved in dist/');
