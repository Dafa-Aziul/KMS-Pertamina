import crypto from 'crypto';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import { extractText } from 'unpdf';
import mammoth from 'mammoth';
import { prisma } from '@/config/database';
import { env } from '@/config/env';
import { VERSION_STATUS } from '@/constants/status';
import { AiProvider } from '@/utils/ai-provider';
import { VectorStore, KmsKnowledgeChunkRecord } from '@/utils/vector-store';
import { AiQueryCache } from '@/utils/ai-cache';

interface RawSectionSeed {
  source_type: 'SECTION' | 'DOCUMENT';
  section_tab: string;
  document_id: string;
  source_label: string;
  content: string;
}

export class AiIngestionHelper {
  static splitTextIntoChunks(
    text: string,
    chunkSize = 600,
    overlap = 80
  ): string[] {
    const cleaned = text.trim();
    if (!cleaned) return [];
    if (cleaned.length <= chunkSize) return [cleaned];

    const chunks: string[] = [];
    let startIndex = 0;
    const step = Math.max(chunkSize - overlap, 100);

    while (startIndex < cleaned.length) {
      const slice = cleaned.slice(startIndex, startIndex + chunkSize).trim();
      if (slice.length > 0) {
        chunks.push(slice);
      }
      if (startIndex + chunkSize >= cleaned.length) {
        break;
      }
      startIndex += step;
    }

    return chunks;
  }

  private static cleanExtractedText(raw: string): string {
    return raw
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  static async extractTextFromDocument(
    filePath: string,
    fileExtension: string
  ): Promise<string> {
    const normalized = filePath.replace(/^\/+/, '');
    const fullPath = path.join(process.cwd(), normalized);

    if (!fs.existsSync(fullPath)) {
      return '';
    }

    try {
      const ext = (fileExtension || path.extname(fullPath))
        .toLowerCase()
        .replace(/^\./, '');
      const fileBuffer = await fsPromises.readFile(fullPath);

      if (ext === 'pdf') {
        const uint8Array = new Uint8Array(fileBuffer);
        const { text } = await extractText(uint8Array, { mergePages: true });
        const rawText = Array.isArray(text) ? text.join('\n') : String(text || '');
        return this.cleanExtractedText(rawText);
      }

      if (ext === 'docx') {
        const result = await mammoth.extractRawText({ buffer: fileBuffer });
        return this.cleanExtractedText(result.value || '');
      }

      if (ext === 'txt' || ext === 'md' || ext === 'json' || ext === 'csv') {
        return this.cleanExtractedText(fileBuffer.toString('utf-8'));
      }

      return '';
    } catch (err) {
      console.warn(`[AiIngestionHelper] Failed to parse document file '${fullPath}':`, err);
      return '';
    }
  }

  static async indexPublishedVersion(versionId: string): Promise<{
    app_id: string;
    version_id: string;
    chunks_indexed: number;
  }> {
    const version = await prisma.application_versions.findUnique({
      where: { id: versionId },
      include: {
        application: {
          include: {
            pic: { select: { name: true, email: true, job_title: true } },
            project: {
              include: {
                function: { select: { name: true } },
                team_leader: { select: { name: true, email: true } },
                manager: { select: { name: true, email: true } },
                vp: { select: { name: true, email: true } }
              }
            }
          }
        },
        about: true,
        information: true,
        links: true,
        roles: true,
        features: {
          include: {
            flows: true,
            screens: true,
            role_accesses: { include: { role: true } }
          }
        },
        layers: { orderBy: { layer_order: 'asc' } },
        tech_stacks: true,
        history: { orderBy: { history_date: 'desc' } },
        team: true,
        documents: true
      }
    });

    if (!version || version.status !== VERSION_STATUS.PUBLISHED) {
      return { app_id: version?.application_id || '', version_id: versionId, chunks_indexed: 0 };
    }

    const app = version.application;
    const proj = app.project;
    const appName = app.application_name;
    const projName = proj.project_name;
    const verNum = version.version_number;

    const seeds: RawSectionSeed[] = [];

    // 1. Section 1: About & Application Metadata
    const aboutLines: string[] = [
      `Nama Aplikasi: ${appName} (Versi Aktif: v${verNum})`,
      `Proyek: ${projName} | Divisi/Fungsi: ${proj.function?.name || '-'}`,
      `Tipe Aplikasi: ${app.application_type} | Status Pengembangan: ${app.development_status}`,
      `PIC Lead Developer: ${app.pic?.name || '-'} (${app.pic?.email || '-'})`,
      `Team Leader Proyek: ${proj.team_leader?.name || '-'} | Manager: ${proj.manager?.name || '-'} | VP: ${proj.vp?.name || '-'}`,
      `Deskripsi Aplikasi: ${app.description || '-'}`
    ];
    if (version.about) {
      aboutLines.push(
        `Ringkasan Eksekutif (Overview): ${version.about.overview}`,
        `Tujuan Bisnis (Objective): ${version.about.objective}`,
        `Target Pengguna (Target User): ${version.about.target_user}`
      );
    }
    seeds.push({
      source_type: 'SECTION',
      section_tab: 'about',
      document_id: '',
      source_label: `${appName} v${verNum} — 1. About`,
      content: aboutLines.join('\n')
    });

    // 2. Section 2: Information
    if (version.information) {
      const info = version.information;
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'information',
        document_id: '',
        source_label: `${appName} v${verNum} — 2. Information`,
        content: [
          `Status Operasional: ${info.status || '-'}`,
          `Pertama Kali Dikembangkan: ${info.first_developed ? info.first_developed.toISOString().split('T')[0] : '-'}`,
          `Total Pengguna: ${info.total_users || '-'}`,
          `Pengembang Utama / Vendor: ${info.developer || '-'}`
        ].join('\n')
      });
    }

    // 3. Section 3: Links
    if (version.links.length > 0) {
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'links',
        document_id: '',
        source_label: `${appName} v${verNum} — 3. Links`,
        content: version.links
          .map((l) => `- [${l.link_type}] ${l.label}: ${l.url}`)
          .join('\n')
      });
    }

    // 4. Section 4: Roles
    if (version.roles.length > 0) {
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'roles',
        document_id: '',
        source_label: `${appName} v${verNum} — 4. Roles`,
        content: version.roles
          .map((r) => `- Role ${r.role_name} (Level Akses: ${r.access_level || '-'}): ${r.description || '-'}`)
          .join('\n')
      });
    }

    // 5. Section 5: Features, Flows & Screens
    if (version.features.length > 0) {
      const featureText = version.features
        .map((f) => {
          const rolesAllowed = f.role_accesses.map((ra) => ra.role?.role_name).filter(Boolean).join(', ');
          const flowsText = f.flows
            .map((fl) => `  * Alur ${fl.flow_name} (${fl.flow_type}): ${fl.description || '-'}`)
            .join('\n');
          const screensText = f.screens
            .map((sc) => `  * Layar ${sc.screen_name}: ${sc.description || '-'}`)
            .join('\n');
          return [
            `Fitur: ${f.feature_name}`,
            `Deskripsi Fitur: ${f.description}`,
            rolesAllowed ? `Role yang Mengakses: ${rolesAllowed}` : '',
            flowsText,
            screensText
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n\n');

      seeds.push({
        source_type: 'SECTION',
        section_tab: 'features',
        document_id: '',
        source_label: `${appName} v${verNum} — 5. Features`,
        content: featureText
      });
    }

    // 6. Section 6: Architecture Layers
    if (version.layers.length > 0) {
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'architecture',
        document_id: '',
        source_label: `${appName} v${verNum} — 6. Architecture`,
        content: version.layers
          .map((ly) => `- Layer ${ly.layer_order} (${ly.layer_type}) ${ly.layer_name}: ${ly.description || '-'}`)
          .join('\n')
      });
    }

    // 7. Section 7: Technology Stack
    if (version.tech_stacks.length > 0) {
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'tech_stacks',
        document_id: '',
        source_label: `${appName} v${verNum} — 7. Tech Stacks`,
        content: version.tech_stacks
          .map((t) => `- Kategori ${t.category}: ${t.technology_name} (${t.value || 'Standar'})`)
          .join('\n')
      });
    }

    // 8. Section 8: Development History
    if (version.history.length > 0) {
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'history',
        document_id: '',
        source_label: `${appName} v${verNum} — 8. History`,
        content: version.history
          .map((h) => `- [${h.history_date.toISOString().split('T')[0]}] ${h.title}: ${h.description}`)
          .join('\n')
      });
    }

    // 9. Section 9: Team Developers
    if (version.team.length > 0) {
      seeds.push({
        source_type: 'SECTION',
        section_tab: 'team',
        document_id: '',
        source_label: `${appName} v${verNum} — 9. Team`,
        content: version.team
          .map((m) => `- ${m.name} sebagai ${m.role} (Kontak: ${m.contact || '-'})`)
          .join('\n')
      });
    }

    // 10. Section 10: Documents (Metadata + Extracted PDF/DOCX Text)
    for (const doc of version.documents) {
      const extractedText = await this.extractTextFromDocument(
        doc.file_path,
        doc.file_extension
      );

      const docHeader = [
        `Nama Dokumen: ${doc.document_name} (${doc.file_name})`,
        `Kategori Dokumen: ${doc.category} | Versi Dokumen: ${doc.version_number}`,
        `Ringkasan Dokumen: ${doc.summary || '-'}`,
        extractedText.length >= 20 ? `Isi Dokumen:\n${extractedText}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      seeds.push({
        source_type: 'DOCUMENT',
        section_tab: 'documents',
        document_id: doc.id,
        source_label: `${doc.document_name} (${doc.file_name})`,
        content: docHeader
      });
    }

    // Split all seeds into contextualized chunks
    const rawChunks: Array<Omit<KmsKnowledgeChunkRecord, 'vector'>> = [];

    for (const seed of seeds) {
      const slices = this.splitTextIntoChunks(seed.content, 600, 80);
      for (const slice of slices) {
        const contextualizedText = `[Aplikasi: ${appName} (v${verNum}) | Proyek: ${projName} | Sumber: ${seed.source_label}]\n${slice}`;
        rawChunks.push({
          id: crypto.randomUUID(),
          text: contextualizedText,
          project_id: app.project_id,
          app_id: app.id,
          app_name: appName,
          version_id: version.id,
          version_number: verNum,
          source_type: seed.source_type,
          section_tab: seed.section_tab,
          document_id: seed.document_id,
          source_label: seed.source_label
        });
      }
    }

    if (rawChunks.length === 0) {
      return { app_id: app.id, version_id: version.id, chunks_indexed: 0 };
    }

    const embeddings = await AiProvider.embedBatch(rawChunks.map((c) => c.text));
    const finalRecords: KmsKnowledgeChunkRecord[] = rawChunks.map((chunk, idx) => ({
      ...chunk,
      vector: embeddings[idx]
    }));

    await VectorStore.replaceAppChunks(app.id, finalRecords);
    AiQueryCache.invalidateByAppId(app.id);

    return {
      app_id: app.id,
      version_id: version.id,
      chunks_indexed: finalRecords.length
    };
  }

  /**
   * Scans and indexes official KMS platform feature guides (`docs/platform-guide/*.md`)
   * into LanceDB with app_id = 'SYSTEM_KMS'.
   */
  static async indexPlatformGuides(): Promise<{
    guides_indexed: number;
    chunks_indexed: number;
  }> {
    const candidateDirs = [
      path.resolve(process.cwd(), 'docs/platform-guide'),
      path.resolve(process.cwd(), '../docs/platform-guide')
    ];
    const guideDir = candidateDirs.find((d) => fs.existsSync(d));

    if (!guideDir) {
      console.warn('[AiIngestionHelper] platform-guide directory not found at candidate paths.');
      return { guides_indexed: 0, chunks_indexed: 0 };
    }

    const files = (await fsPromises.readdir(guideDir)).filter((f) => f.endsWith('.md')).sort();
    if (files.length === 0) {
      return { guides_indexed: 0, chunks_indexed: 0 };
    }

    const fileContents = await Promise.all(
      files.map(async (file) => ({
        file,
        raw: await fsPromises.readFile(path.join(guideDir, file), 'utf-8')
      }))
    );

    const guidesHash = crypto
      .createHash('sha256')
      .update(fileContents.map((f) => `${f.file}\n${f.raw}`).join('\n---\n'))
      .digest('hex');

    const hashFilePath = path.join(path.resolve(env.VECTOR_STORAGE_PATH), '.platform-guides.sha256');
    const tableExists = await VectorStore.hasKnowledgeTable();
    if (tableExists && fs.existsSync(hashFilePath)) {
      const savedHash = (await fsPromises.readFile(hashFilePath, 'utf-8')).trim();
      if (savedHash === guidesHash) {
        return { guides_indexed: 0, chunks_indexed: 0 };
      }
    }

    const rawChunks: Array<Omit<KmsKnowledgeChunkRecord, 'vector'>> = [];

    for (const { file, raw } of fileContents) {

      const match = raw.match(/^---\s*([\s\S]*?)\s*---\s*([\s\S]*)$/);
      let title = path.basename(file, '.md').replace(/^\d+-/, '').replace(/-/g, ' ');
      let allowedRoles = ['ALL'];
      let targetRoute = '/';
      let body = raw;

      if (match) {
        const yamlContent = match[1];
        body = match[2].trim();

        const titleMatch = yamlContent.match(/title:\s*["']?([^"'\n\r]+)["']?/);
        if (titleMatch) title = titleMatch[1].trim();

        const routeMatch = yamlContent.match(/target_route:\s*["']?([^"'\n\r]+)["']?/);
        if (routeMatch) targetRoute = routeMatch[1].trim();

        const rolesMatch = yamlContent.match(/allowed_roles:\s*\[(.*?)\]/);
        if (rolesMatch) {
          allowedRoles = rolesMatch[1]
            .split(',')
            .map((r) => r.replace(/["'\s]/g, ''))
            .filter(Boolean);
        }
      }

      const slices = this.splitTextIntoChunks(body, 600, 80);
      const rolesStr = allowedRoles.join(', ');

      for (const slice of slices) {
        const contextualizedText = `[PANDUAN RESMI FITUR KMS: ${title} | Target Route: ${targetRoute} | Target Pembaca: ${rolesStr}]\n${slice}`;
        rawChunks.push({
          id: crypto.randomUUID(),
          text: contextualizedText,
          project_id: 'SYSTEM',
          app_id: 'SYSTEM_KMS',
          app_name: 'Panduan Resmi KMS',
          version_id: 'SYSTEM',
          version_number: '1.0.0',
          source_type: 'PLATFORM_GUIDE',
          section_tab: targetRoute,
          document_id: allowedRoles.join(','),
          source_label: title
        });
      }
    }

    if (rawChunks.length === 0) {
      return { guides_indexed: files.length, chunks_indexed: 0 };
    }

    const embeddings = await AiProvider.embedBatch(rawChunks.map((c) => c.text));
    const finalRecords: KmsKnowledgeChunkRecord[] = rawChunks.map((chunk, idx) => ({
      ...chunk,
      vector: embeddings[idx]
    }));

    await VectorStore.replaceAppChunks('SYSTEM_KMS', finalRecords);
    AiQueryCache.invalidateByAppId('SYSTEM_KMS');

    await fsPromises.mkdir(path.dirname(hashFilePath), { recursive: true });
    await fsPromises.writeFile(hashFilePath, guidesHash, 'utf-8');

    return {
      guides_indexed: files.length,
      chunks_indexed: finalRecords.length
    };
  }
}

export default AiIngestionHelper;
