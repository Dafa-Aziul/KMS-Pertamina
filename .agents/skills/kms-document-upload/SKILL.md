---
name: kms-document-upload
description: >-
  Use this skill when implementing, configuring, or debugging file uploads with Multer,
  local disk storage structure, and streaming SHA-256 file checksum calculation for application documents.
---

# KMS Document Upload & Checksum Runbook

## 1. Storage Configuration Directives
- **Storage Target**: Local Disk Storage at `./storage/documents/applications/{application_id}/`.
- **Max File Size**: 25 MB (`MAX_FILE_SIZE_MB=25`).
- **Approved MIME Types**: PDF, Word (`docx`), Excel (`xlsx`), Images (`png`, `jpeg`), Archives (`zip`).
- **Database Record**: Each uploaded file records `file_name`, `file_path`, `file_size_bytes`, `mime_type`, and `file_hash` in `application_documents`.

## 2. Streaming SHA-256 Checksum Helper (`src/utils/file-hash.ts`)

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

## 3. Multer Middleware Setup (`src/middlewares/upload.middleware.ts`)

```typescript
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const appId = req.params.appId || 'common';
    const uploadPath = path.join(process.cwd(), 'storage', 'documents', 'applications', appId);

    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

export const documentUpload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 } // 25 MB
});
```

## 4. Service Pipeline Pattern
1. Multer writes physical file to `./storage/documents/applications/{app_id}/`.
2. Service validates target version status (`DRAFT`).
3. Service calls `calculateFileHash(filePath)`.
4. Service inserts row in `application_documents` with computed hash and metadata.
5. On document delete, service removes record from database AND deletes the physical file from disk using `fs.promises.unlink`.
