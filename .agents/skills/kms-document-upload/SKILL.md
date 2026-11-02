---
name: kms-document-upload
description: >-
  Use this skill when implementing, configuring, or debugging file uploads with Multer,
  local disk storage subfolder hierarchy (projects, applications, versions, screens, flows, documents),
  hybrid public/private serving, and streaming SHA-256 file checksum calculation for application documents.
---

# KMS Storage Subfolder Hierarchy & Media Management Runbook (`kms-document-upload`)

This runbook defines the authoritative storage directory architecture, file naming conventions, modular upload middlewares, hybrid access control, and deep-cloning lifecycle behaviors for all uploaded photos, images, and formal documents in KMS.

---

## 1. Enterprise Storage Directory Hierarchy

All files are stored locally on disk under the `./storage/` root directory using an **Entity-First Hierarchical Architecture**:

```
d:\Magang\KMS\storage\
├── public/                                      # Static Public Access (Direct <img> load)
│   ├── projects/
│   │   └── {projectId}/
│   │       └── images/                          # Project banner / logo (projects.image_url)
│   └── applications/
│       └── {applicationId}/
│           ├── icon/                            # Application icon / thumbnail (applications.image_url)
│           └── versions/
│               └── {versionId}/
│                   ├── screens/                 # Mockup screens (feature_screens.image_url)
│                   └── flows/                   # Process flow diagrams (feature_flows.preview_url)
│
└── private/                                     # Protected Access (Authenticated Stream Download)
    └── applications/
        └── {applicationId}/
            └── versions/
                └── {versionId}/
                    └── documents/               # Formal documents: BRD, FSD, SOP, Network Diagram
```

### Hierarchy Separation Principles:
1. **Public Static Media (`/storage/public/...`)**:
   - High-throughput UI visual assets (project banner, application icon, feature UI screens, and workflow diagram previews).
   - Served directly via Express static mount (`app.use('/storage/public', express.static(...))`) for optimal browser caching and zero controller overhead in `<img>` tags.
2. **Private Protected Documents (`/storage/private/...`)**:
   - Confidential enterprise documents containing sensitive business requirements, database architectures, or network topology.
   - **Never served statically**. Must be accessed strictly via the authenticated streaming endpoint:
     `GET /api/v1/applications/:appId/versions/:versionId/documents/:docId/download`
     (enforcing `authGuard` and `requireResourceAccess('application')`).

---

## 2. File Naming Strategy & Sanitization

To eliminate file name collisions, path traversal attacks (`../../`), and special character encoding bugs:

- **Formula**: `${Date.now()}-${uuidv4().substring(0, 8)}${extension}`
- **Example**: `1729000000000-8f334b3c.png`
- **Database Metadata**: The original human-readable filename (e.g. `BRD_KMS_Digital_v2.pdf`) is preserved in the database (`application_documents.file_name` or `feature_screens.screen_name`), while the physical disk file uses the deterministic timestamp-UUID format.

---

## 3. Modular Multer Middlewares (`src/middlewares/upload.middleware.ts`)

Two dedicated, strictly validated upload middlewares are provided:

```typescript
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { Request } from 'express';

export type UploadTarget = 
  | 'project-image'
  | 'app-icon'
  | 'version-screen'
  | 'version-flow'
  | 'version-document';

// Dynamic subfolder resolver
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
  }

  const fullPath = path.join(root, subPath);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }

  return fullPath;
}

// Storage engine with Timestamp + UUID naming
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
      const filename = `${Date.now()}-${uuidv4().substring(0, 8)}${ext}`;
      cb(null, filename);
    }
  });
}

// 1. Image Upload Middleware (Max 10 MB, strictly images)
export const uploadImage = (target: 'project-image' | 'app-icon' | 'version-screen' | 'version-flow') => {
  return multer({
    storage: createDiskStorage(target),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
    fileFilter: (req, file, cb) => {
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('INVALID_IMAGE_FORMAT: Only JPEG, PNG, WEBP, and SVG are allowed.'));
      }
    }
  });
};

### Direct Icon Upload on Application Creation (`POST /applications`)
* **Single-Request Experience**: Client can upload the application icon directly in `POST /applications` using `multipart/form-data` with field name `icon`.
* **Pre-Generated UUID Routing**: A route middleware (`prepareAppIdForUpload`) assigns `req.params.appId = crypto.randomUUID()` prior to Multer execution so the file is written immediately to its authoritative folder:
  `storage/public/applications/{appId}/icon/{Date.now()}-{uuid8}.png`
* **Auto-Cleanup on Error**: If payload validation fails (e.g. Zod validation error), the controller automatically unlinks `req.file.path` to eliminate orphaned files on disk.
* **Update Endpoint**: Subsequent logo/icon modifications are handled by `POST /applications/:appId/upload-icon`.

// 2. Document Upload Middleware (Max 25 MB, PDFs, Docs, Sheets, Archives)
export const uploadDocument = multer({
  storage: createDiskStorage('version-document'),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
      'application/msword', // doc
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
      'application/vnd.ms-excel', // xls
      'application/zip',
      'application/x-zip-compressed',
      'image/png',
      'image/jpeg'
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_DOCUMENT_FORMAT: Only PDF, DOCX, XLSX, ZIP, PNG, and JPEG are allowed.'));
    }
  }
});
```

---

## 4. Streaming SHA-256 Checksum Helper (`src/utils/file-hash.ts`)

For tamper-evidence and audit verification, all documents uploaded into `application_documents` must compute a SHA-256 stream hash:

```typescript
import fs from 'fs';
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
```

---

## 5. Add Version Deep-Copy Lifecycle Behavior

When `POST /api/v1/applications/:appId/versions` deep-clones a published version:
1. The transaction duplicates database rows across all 10 sections.
2. In the file system, the service recursively copies the version's public screens and private documents:
   ```typescript
   import fs from 'fs';
   import path from 'path';

   export async function copyVersionFiles(appId: string, sourceVersionId: string, newVersionId: string) {
     const copyDirectory = async (src: string, dest: string) => {
       if (!fs.existsSync(src)) return;
       await fs.promises.mkdir(dest, { recursive: true });
       const entries = await fs.promises.readdir(src, { withFileTypes: true });

       for (const entry of entries) {
         const srcPath = path.join(src, entry.name);
         const destPath = path.join(dest, entry.name);

         if (entry.isDirectory()) {
           await copyDirectory(srcPath, destPath);
         } else {
           await fs.promises.copyFile(srcPath, destPath);
         }
       }
     };

     // 1. Copy Public Screens & Flows
     const srcPublic = path.join(process.cwd(), 'storage', 'public', 'applications', appId, 'versions', sourceVersionId);
     const destPublic = path.join(process.cwd(), 'storage', 'public', 'applications', appId, 'versions', newVersionId);
     await copyDirectory(srcPublic, destPublic);

     // 2. Copy Private Documents
     const srcPrivate = path.join(process.cwd(), 'storage', 'private', 'applications', appId, 'versions', sourceVersionId);
     const destPrivate = path.join(process.cwd(), 'storage', 'private', 'applications', appId, 'versions', newVersionId);
     await copyDirectory(srcPrivate, destPrivate);
   }
   ```
3. **Strict Immutability Guarantee**: Modifications, deletions, or new uploads in the `DRAFT` version (`newVersionId`) will NEVER alter or delete physical files belonging to the active `PUBLISHED` version (`sourceVersionId`).
