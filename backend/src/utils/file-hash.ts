import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export function calculateFileHash(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

export async function copyVersionFiles(
  appId: string,
  sourceVersionId: string,
  newVersionId: string
): Promise<void> {
  const copyDir = async (src: string, dest: string) => {
    if (!fs.existsSync(src)) return;
    await fs.promises.mkdir(dest, { recursive: true });
    const entries = await fs.promises.readdir(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      if (entry.isDirectory()) {
        await copyDir(srcPath, destPath);
      } else {
        await fs.promises.copyFile(srcPath, destPath);
      }
    }
  };

  const root = process.cwd();
  const srcPublic = path.join(root, 'storage', 'public', 'applications', appId, 'versions', sourceVersionId);
  const destPublic = path.join(root, 'storage', 'public', 'applications', appId, 'versions', newVersionId);
  await copyDir(srcPublic, destPublic);

  const srcPrivate = path.join(root, 'storage', 'private', 'applications', appId, 'versions', sourceVersionId);
  const destPrivate = path.join(root, 'storage', 'private', 'applications', appId, 'versions', newVersionId);
  await copyDir(srcPrivate, destPrivate);
}

export function deleteFileSafe(relativePath?: string | null): void {
  if (!relativePath) return;
  const normalized = relativePath.replace(/^\/+/, '');
  const fullPath = path.join(process.cwd(), normalized);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore if file is locked by OS
    }
  }
}

export function deleteDirectorySafe(relativeDirPath: string): void {
  if (!relativeDirPath) return;
  const normalized = relativeDirPath.replace(/^\/+/, '');
  const fullPath = path.join(process.cwd(), normalized);
  if (fs.existsSync(fullPath)) {
    try {
      fs.rmSync(fullPath, { recursive: true, force: true });
    } catch {
      // Ignore if directory is locked by OS
    }
  }
}

