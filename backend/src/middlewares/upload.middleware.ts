import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Request } from 'express';
import { AppError } from '@/utils/app-error';

const UUID_OR_UNASSIGNED = /^(unassigned|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const MAX_DOCUMENT_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

const MIME_TO_ALLOWED_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel': ['.xls'],
  'application/zip': ['.zip'],
  'application/x-zip-compressed': ['.zip']
};

function hasValidMimeAndExtension(file: Express.Multer.File, allowedMimes: string[]): boolean {
  if (!allowedMimes.includes(file.mimetype)) return false;
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = MIME_TO_ALLOWED_EXT[file.mimetype];
  return Boolean(allowedExts && allowedExts.includes(ext));
}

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

  if (
    !UUID_OR_UNASSIGNED.test(projectId) ||
    !UUID_OR_UNASSIGNED.test(appId) ||
    !UUID_OR_UNASSIGNED.test(versionId)
  ) {
    throw AppError.badRequest('INVALID_UPLOAD_PATH', 'Parameter path unggahan tidak valid.');
  }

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

  const storageRoot = path.resolve(root, 'storage');
  const fullPath = path.resolve(root, subPath);
  if (!fullPath.startsWith(storageRoot + path.sep)) {
    throw AppError.badRequest('INVALID_UPLOAD_PATH', 'Tujuan unggahan berada di luar direktori penyimpanan.');
  }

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
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
      if (hasValidMimeAndExtension(file, allowedMimes)) {
        cb(null, true);
      } else {
        cb(new Error('INVALID_IMAGE_FORMAT: Format gambar tidak didukung. Gunakan JPEG, PNG, atau WEBP.'));
      }
    }
  });
};

export const uploadDocument = multer({
  storage: createDiskStorage('version-document'),
  limits: { fileSize: MAX_DOCUMENT_UPLOAD_BYTES },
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
    if (hasValidMimeAndExtension(file, allowedMimes)) {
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
      'application/pdf'
    ];
    if (hasValidMimeAndExtension(file, allowedMimes)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_ROLE_USECASE_FORMAT: Format berkas tidak didukung. Gunakan PNG, JPG, WEBP, atau PDF.'));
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
      'application/pdf'
    ];
    if (hasValidMimeAndExtension(file, allowedMimes)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_ARCH_DIAGRAM_FORMAT: Format berkas tidak didukung. Gunakan PNG, JPG, WEBP, atau PDF.'));
    }
  }
});

export const uploadSoldesTemp = multer({
  storage: createDiskStorage('soldes-temp'),
  limits: { fileSize: MAX_DOCUMENT_UPLOAD_BYTES },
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
          'INVALID_SOLDES_FORMAT: Berkas SolDes hanya mendukung format .docx atau .pdf (maks. 100 MB).'
        )
      );
    }
  }
});
