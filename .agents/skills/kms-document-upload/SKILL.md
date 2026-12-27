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

All files are stored locally on disk under the `backend/storage/` root directory using an **Entity-First Hierarchical Architecture**:

```
d:\Magang\KMS\backend\storage\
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
│                   ├── flows/                   # Process flow & activity diagrams (feature_flows.preview_url)
│                   ├── role-usecases/           # Use Case diagrams (application_role_attachments.file_url)
│                   └── architecture-diagrams/   # Architecture & ERD diagrams (application_architecture_diagrams.file_url)
│
└── private/                                     # Protected Access (Authenticated Stream Download)
    ├── _tmp/
    │   └── soldes/                              # Temporary SolDes import staging (1-hour TTL)
    └── applications/
        └── {applicationId}/
            └── versions/
                └── {versionId}/
                    └── documents/               # Formal documents: BRD, FSD/SDD, UAT, SOP, .drawio.zip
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

- **Formula**: `${Date.now()}-${crypto.randomUUID().substring(0, 8)}${extension}`
- **Example**: `1729000000000-8f334b3c.png`
- **Database Metadata**: The original human-readable filename (e.g. `BRD_KMS_Digital_v2.pdf`) is preserved in the database (`application_documents.file_name` or `feature_screens.screen_name`), while the physical disk file uses the deterministic timestamp-UUID format.

---

## 3. Modular Multer Middlewares (`src/middlewares/upload.middleware.ts`)

Five dedicated, strictly validated upload middlewares are provided, with UUID + path-traversal guards and `MIME_TO_ALLOWED_EXT` extension cross-checking (SVG uploads are explicitly disallowed):

```typescript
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

export type UploadTarget =
  | 'project-image'
  | 'app-icon'
  | 'version-screen'
  | 'version-flow'
  | 'version-document'
  | 'version-role-usecase'
  | 'version-arch-diagram'
  | 'soldes-temp';

// Dynamic subfolder resolver with UUID + storage-root path-traversal guard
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

// Storage engine with Timestamp + crypto.randomUUID() naming
export function createDiskStorage(target: UploadTarget) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      try {
        cb(null, resolveUploadDestination(req, target));
      } catch (err) {
        cb(err as Error, '');
      }
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueSuffix = crypto.randomUUID().substring(0, 8);
      cb(null, `${Date.now()}-${uniqueSuffix}${ext}`);
    }
  });
}

// 1. Image Upload Middleware (Max 10 MB; JPEG, PNG, WEBP — no SVG)
export const uploadImage = (target: 'project-image' | 'app-icon' | 'version-screen' | 'version-flow') => ...

// 2. Document Upload Middleware (Max 100 MB; PDF, DOCX, DOC, XLSX, XLS, ZIP, PNG, JPEG)
export const uploadDocument = multer({
  storage: createDiskStorage('version-document'),
  limits: { fileSize: MAX_DOCUMENT_UPLOAD_BYTES },
  ...
});

// 3. Role Use Case Diagram Files (Max 15 MB per file, max 10 files; JPEG, PNG, WEBP, PDF)
export const uploadRoleUseCaseFiles = multer({
  storage: createDiskStorage('version-role-usecase'),
  limits: { fileSize: 15 * 1024 * 1024, files: 10 },
  ...
});

// 4. Architecture & ERD Diagram Files (Max 15 MB per file, max 10 files; JPEG, PNG, WEBP, PDF)
export const uploadArchitectureDiagramFiles = multer({
  storage: createDiskStorage('version-arch-diagram'),
  limits: { fileSize: 15 * 1024 * 1024, files: 10 },
  ...
});

// 5. SolDes Temp Import Upload (Max 100 MB; .docx or .pdf)
export const uploadSoldesTemp = multer({
  storage: createDiskStorage('soldes-temp'),
  limits: { fileSize: MAX_DOCUMENT_UPLOAD_BYTES },
  ...
});
```

### Unified Single-Endpoint Image Upload on Projects & Applications (`POST` & `PUT`)
* **Project Banner Upload (`POST /projects` & `PUT /projects/:projectId`)**:
  - **Create (`POST /projects`)**: Uses `prepareProjectIdForUpload` (`req.params.projectId = crypto.randomUUID()`) + `uploadImage('project-image').single('image')` so clients can send both project metadata and the optional `image` banner file in a single `multipart/form-data` request (or plain `application/json` if no image is uploaded).
  - **Update (`PUT /projects/:projectId`)**: Uses `uploadImage('project-image').single('image')` so updating project metadata and replacing the banner image occur in a single endpoint; the old image file on disk is automatically deleted after the DB transaction commits.
* **Application Icon Upload (`POST /applications` & `PUT /applications/:appId`)**:
  - **Create (`POST /applications`)**: Uses `prepareAppIdForUpload` (`req.params.appId = crypto.randomUUID()`) + `uploadImage('app-icon').single('icon')` so clients can upload the application `icon` directly when creating the application in a single `multipart/form-data` request (or plain `application/json` if no icon is uploaded).
  - **Update (`PUT /applications/:appId`)**: Uses `uploadImage('app-icon').single('icon')` so updating application metadata and replacing the `icon` occur in a single endpoint; the previous icon file on disk is automatically deleted after the DB transaction commits.
* **Auto-Cleanup on Validation Error**: If payload validation fails (e.g. Zod error or foreign key not found), the controller automatically unlinks `req.file.path` to prevent orphaned files on disk.
* **No Separate Upload Endpoints**: Separate `/projects/:projectId/upload-image` and `/applications/:appId/upload-icon` endpoints have been consolidated directly into `POST / PUT /projects` and `POST / PUT /applications`.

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
