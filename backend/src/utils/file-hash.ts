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

export function resolveSafeStoragePath(
  relativePath?: string | null,
  subRoot: 'storage' | 'storage/public' | 'storage/private' = 'storage'
): string | null {
  if (!relativePath || !relativePath.trim()) return null;
  const baseDir = path.resolve(process.cwd(), subRoot);
  const normalized = relativePath.trim().replace(/^\/+/, '');
  const resolved = path.resolve(process.cwd(), normalized);
  const rel = path.relative(baseDir, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return null;
  }
  if (fs.existsSync(resolved) && fs.existsSync(baseDir)) {
    const realBase = fs.realpathSync(baseDir);
    const realTarget = fs.realpathSync(resolved);
    const realRel = path.relative(realBase, realTarget);
    if (!realRel || realRel.startsWith('..') || path.isAbsolute(realRel)) {
      return null;
    }
  }
  return resolved;
}

export function deleteFileSafe(relativePath?: string | null): void {
  const fullPath = resolveSafeStoragePath(relativePath, 'storage');
  if (!fullPath) return;
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore if file is locked by OS
    }
  }
}

export function deleteDirectorySafe(relativeDirPath: string): void {
  const fullPath = resolveSafeStoragePath(relativeDirPath, 'storage');
  if (!fullPath) return;
  if (fs.existsSync(fullPath)) {
    try {
      fs.rmSync(fullPath, { recursive: true, force: true });
    } catch {
      // Ignore if directory is locked by OS
    }
  }
}

export function cleanupUploadedFiles(req: {
  file?: { path?: string };
  files?: unknown;
}): void {
  const filesList: unknown[] = [];
  if (req.file) filesList.push(req.file);
  if (Array.isArray(req.files)) {
    filesList.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    for (const val of Object.values(req.files as Record<string, unknown>)) {
      if (Array.isArray(val)) filesList.push(...val);
    }
  }
  for (const f of filesList) {
    const filePath = f && typeof f === 'object' && 'path' in f ? (f as { path?: unknown }).path : undefined;
    if (typeof filePath === 'string' && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Ignore unlink errors
      }
    }
  }
}

