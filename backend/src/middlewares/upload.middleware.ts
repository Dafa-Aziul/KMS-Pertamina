import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Request } from 'express';

export type UploadTarget = 
  | 'project-image'
  | 'app-icon'
  | 'version-screen'
  | 'version-flow'
  | 'version-document'
  | 'version-role-usecase'
  | 'version-arch-diagram'
  | 'soldes-temp';

export function resolveUploadDestination(req: Request, target: UploadTarget): string {
  const root = process.cwd();
  const projectId = req.params.projectId || 'unassigned';
  const appId = req.params.appId || 'unassigned';
  const versionId = req.params.versionId || 'unassigned';

  let subPath = '';

  switch (target) {
    case 'project-image':
      subPath = path.join('storage', 'public', 'projects', projectId, 'images');
      break;
    case 'app-icon':
      subPath = path.join('storage', 'public', 'applications', appId, 'icon');
      break;
    case 'version-screen':
      subPath = path.join('storage', 'public', 'applications', appId, 'versions', versionId, 'screens');
      break;
    case 'version-flow':
      subPath = path.join('storage', 'public', 'applications', appId, 'versions', versionId, 'flows');
      break;
    case 'version-document':
      subPath = path.join('storage', 'private', 'applications', appId, 'versions', versionId, 'documents');
      break;
    case 'version-role-usecase':
      subPath = path.join('storage', 'public', 'applications', appId, 'versions', versionId, 'role-usecases');
      break;
    case 'version-arch-diagram':
      subPath = path.join('storage', 'public', 'applications', appId, 'versions', versionId, 'architecture-diagrams');
      break;
    case 'soldes-temp':
      subPath = path.join('storage', 'private', '_tmp', 'soldes');
      break;
  }

  const fullPath = path.join(root, subPath);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }

  return fullPath;
}

export function createDiskStorage(target: UploadTarget) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      try {
        const dest = resolveUploadDestination(req, target);
        cb(null, dest);
      } catch (err) {
        cb(err as Error, '');
      }
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueSuffix = crypto.randomUUID().substring(0, 8);
      const filename = `${Date.now()}-${uniqueSuffix}${ext}`;
      cb(null, filename);
    }
  });
}

export const uploadImage = (target: 'project-image' | 'app-icon' | 'version-screen' | 'version-flow') => {
  return multer({
    storage: createDiskStorage(target),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
    fileFilter: (req, file, cb) => {
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('INVALID_IMAGE_FORMAT: Format gambar tidak didukung. Gunakan JPEG, PNG, WEBP, atau SVG.'));
      }
    }
  });
};

export const uploadDocument = multer({
  storage: createDiskStorage('version-document'),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/zip',
      'application/x-zip-compressed',
      'image/png',
      'image/jpeg'
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_DOCUMENT_FORMAT: Format dokumen tidak didukung. Gunakan PDF, DOCX, XLSX, ZIP, PNG, atau JPEG.'));
    }
  }
});

export const uploadRoleUseCaseFiles = multer({
  storage: createDiskStorage('version-role-usecase'),
  limits: { fileSize: 15 * 1024 * 1024, files: 10 }, // 15 MB per file, max 10 files
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'application/pdf'
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_ROLE_USECASE_FORMAT: Format berkas tidak didukung. Gunakan PNG, JPG, WEBP, SVG, atau PDF.'));
    }
  }
});

export const uploadArchitectureDiagramFiles = multer({
  storage: createDiskStorage('version-arch-diagram'),
  limits: { fileSize: 15 * 1024 * 1024, files: 10 }, // 15 MB per file, max 10 files
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'application/pdf'
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_ARCH_DIAGRAM_FORMAT: Format berkas tidak didukung. Gunakan PNG, JPG, WEBP, SVG, atau PDF.'));
    }
  }
});

export const uploadSoldesTemp = multer({
  storage: createDiskStorage('soldes-temp'),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if ((ext === '.docx' || ext === '.pdf') && allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          'INVALID_SOLDES_FORMAT: Berkas SolDes hanya mendukung format .docx atau .pdf (maks. 25 MB).'
        )
      );
    }
  }
});
