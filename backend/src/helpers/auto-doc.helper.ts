import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/config/database';
import { AppError } from '@/utils/app-error';
import { calculateFileHash } from '@/utils/file-hash';
import { ApplicationMapper } from '@/mappers';
import { syncAboutSection } from '@/helpers/section-sync.helper';
import { VersionHelper } from '@/helpers/version.helper';

const APPLICATION_TYPE_LABELS: Record<string, string> = {
  WEB_APPLICATION: 'Web Application',
  MOBILE_APPLICATION: 'Mobile Application',
  BACKEND_SERVICE: 'Backend Service / API',
  INTEGRATION_SYSTEM: 'Integration System'
};

export interface AutoDocRepoInput {
  repo_tag: string;
  repo_url: string;
  branch?: string | null;
  subfolders?: string[] | null;
}

export class AutoDocHelper {
  private static cachedPertaminaLogoBase64: string | null = null;

  /**
   * Reads the official Pertamina corporate logo (`LogoPertaminaBlue.png`) as Base64
   * so all generated SDD & UAT .docx documents carry the corporate Pertamina header.
   */
  static loadPertaminaLogoBase64(): string | null {
    if (this.cachedPertaminaLogoBase64) return this.cachedPertaminaLogoBase64;

    const candidates = [
      process.env.CORPORATE_LOGO_PATH ? path.resolve(process.env.CORPORATE_LOGO_PATH) : '',
      path.resolve(process.cwd(), '..', 'frontend', 'public', 'images', 'Pertamina-Patra-Niaga-Logo.png'),
      path.resolve(process.cwd(), 'frontend', 'public', 'images', 'Pertamina-Patra-Niaga-Logo.png'),
      path.resolve(process.cwd(), '..', 'frontend', 'public', 'images', 'LogoPertaminaBlue.png'),
      path.resolve(process.cwd(), 'frontend', 'public', 'images', 'LogoPertaminaBlue.png')
    ].filter(Boolean);

    for (const logoPath of candidates) {
      if (fs.existsSync(logoPath)) {
        try {
          const buf = fs.readFileSync(logoPath);
          this.cachedPertaminaLogoBase64 = buf.toString('base64');
          return this.cachedPertaminaLogoBase64;
        } catch {
          // Ignore and try next candidate
        }
      }
    }
    return null;
  }

  /**
   * Loads Application, Project structural leaders, Version, Section 2 Information,
   * and Section 9 Team from MySQL KMS, verifies Hard-Gate requirements, and builds
   * the `DocumentMetadata` payload for the Python Auto-Doc Sidecar.
   */
  static async loadAndValidateMetadataFromDb(appId: string, versionId: string) {
    const version = await prisma.application_versions.findFirst({
      where: { id: versionId, application_id: appId },
      include: {
        information: true,
        team: true,
        links: true,
        history: { orderBy: { history_date: 'asc' } },
        application: {
          include: {
            pic: { select: { id: true, name: true, email: true, job_title: true } },
            members: {
              include: {
                user: { select: { id: true, name: true, email: true, job_title: true } }
              }
            },
            project: {
              include: {
                function: { select: { id: true, name: true } },
                pic_project: { select: { id: true, name: true, email: true } },
                manager: { select: { id: true, name: true, email: true } },
                vp: { select: { id: true, name: true, email: true } }
              }
            }
          }
        }
      }
    });

    if (!version) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan.');
    }

    const app = version.application;
    const project = app.project;
    const info = version.information;
    const team = version.team || [];

    const findRoleNames = (roles: string[]) => {
      const lowered = roles.map((r) => r.toLowerCase());
      return team
        .filter((t) => lowered.some((r) => t.role.toLowerCase().includes(r)))
        .map((t) => t.name.trim())
        .filter(Boolean);
    };

    const developerNames = findRoleNames(['developer', 'engineer', 'programmer', 'backend', 'frontend', 'fullstack', 'mobile']);
    const fallbackMemberNames = (app.members || [])
      .filter((m) => m.user_id !== app.pic_id)
      .map((m) => m.user?.name?.trim())
      .filter(Boolean) as string[];

    const effectiveDevelopers = developerNames.length > 0 ? developerNames : fallbackMemberNames;

    const requestorNames = findRoleNames(['application requestor', 'requestor']);
    const bpoNames = findRoleNames(['business process owner', 'bpo']);
    const picNames = findRoleNames(['pic']);
    const leadCoordNames = findRoleNames(['lead coordinator', 'pic project', 'team leader', 'coordinator']);
    const analystNames = findRoleNames(['it solution analyst', 'solution analyst', 'system analyst', 'business analyst', 'analyst']);
    const uiuxNames = findRoleNames(['design ui/ux', 'ui/ux', 'ui', 'ux', 'designer']);

    // HARD-GATE CHECK: 4 Structural Leaders (from Project OR Section 9 Team) + at least 1 Developer
    const missingHardGates: string[] = [];
    if (!app.pic?.name && picNames.length === 0) missingHardGates.push('PIC Aplikasi');
    if (!project.pic_project?.name && leadCoordNames.length === 0) missingHardGates.push('PIC Project / Lead Coordinator');
    if (!project.manager?.name && bpoNames.length === 0) missingHardGates.push('Manager / Business Process Owner');
    if (!project.vp?.name && requestorNames.length === 0) missingHardGates.push('Vice President (VP) / Application Requestor');
    if (effectiveDevelopers.length === 0 && !app.pic?.name) {
      missingHardGates.push('Minimal 1 Developer di Section 9 (Team)');
    }

    if (missingHardGates.length > 0) {
      throw AppError.unprocessable(
        'AUTO_DOC_HARD_GATE_INCOMPLETE',
        `Prasyarat wajib (Hard-Gate) sebelum generate dokumen belum lengkap: ${missingHardGates.join(', ')}.`,
        { missing_hard_gates: missingHardGates }
      );
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const divisionName = project.function?.name || 'IT Digital';

    const documentMetadata: Record<string, any> = {};
    const setMeta = (key: string, val?: string | null) => {
      if (val && val.trim()) {
        documentMetadata[key] = val.trim();
      }
    };

    // SDD Identity & Codification
    setMeta('solution_design_no', info?.solution_design_no);
    setMeta('rfc_number', info?.rfc_number);
    setMeta('version', version.version_number);
    setMeta('document_classification', info?.document_classification || 'Internal');
    setMeta('dev_system_type', info?.dev_system_type || 'NON ERP');
    setMeta('business_relationship_no', info?.business_relationship_no);
    setMeta('business_it_solution_no', info?.business_it_solution_no);
    setMeta('value_chain', info?.value_chain);
    setMeta('application_landscape', info?.application_landscape);

    // Cover Team Project (PREMCO 7 Standard Roles)
    setMeta('entitas', 'PT Pertamina Patra Niaga');
    setMeta('team_application_requestor', requestorNames.join(', ') || project.vp?.name);
    setMeta('team_business_process_owner', bpoNames.join(', ') || project.manager?.name);
    setMeta('team_pic', picNames.join(', ') || app.pic?.name);
    setMeta('team_lead_coordinator', leadCoordNames.join(', ') || project.pic_project?.name);
    setMeta('team_it_solution_analyst', analystNames.join(', '));
    setMeta('team_developer', (effectiveDevelopers.length > 0 ? effectiveDevelopers : [app.pic?.name || '']).filter(Boolean).join(', '));
    setMeta('team_design_uiux', uiuxNames.join(', '));

    // Demographics (Chapter 3 SDD)
    setMeta('business_requestor', info?.business_requestor || divisionName);
    setMeta('business_user', info?.business_user || `Pekerja & Pengguna Fungsi ${divisionName}`);
    setMeta('projected_user_number', info?.total_users);
    setMeta('value_rp', info?.value_rp);
    setMeta('coverage_area', info?.coverage_area);
    setMeta('collaboration_profile', info?.developer || `Internal ${divisionName}`);
    setMeta('technology_capability', APPLICATION_TYPE_LABELS[app.application_type] || app.application_type);

    // How to Access & Security Checklist
    setMeta('access_internal', info?.access_internal || 'YES');
    setMeta('access_internal_remark', info?.access_internal_remark || 'Dapat diakses melalui jaringan internal korporat');
    setMeta('access_published_internet', info?.access_published_internet);
    setMeta('access_published_internet_remark', info?.access_published_internet_remark);
    setMeta('security_penetration_test', info?.security_penetration_test);
    setMeta('security_secure_coding', info?.security_secure_coding);
    setMeta('security_reverse_proxy', info?.security_reverse_proxy);

    // UAT Metadata
    setMeta('related_rfc_number', info?.rfc_number);
    setMeta('related_work_order', info?.work_order_number);
    setMeta('change_owner', bpoNames.join(', ') || project.manager?.name);
    setMeta('prepared_by', picNames.join(', ') || app.pic?.name);
    setMeta('preparation_date', todayIso);
    setMeta('reviewed_by', leadCoordNames.join(', ') || project.pic_project?.name);
    setMeta('review_date', todayIso);
    setMeta(
      'distribution_list',
      [divisionName, project.vp?.name, project.manager?.name, project.pic_project?.name, app.pic?.name]
        .filter(Boolean)
        .join(', ')
    );
    setMeta('quality_review_method', 'End-to-End Functional UAT');
    setMeta('document_version_no', version.version_number);
    setMeta('document_version_date', todayIso);

    // Application Revision History (Section 8 -> SDD Application Revision History table)
    const historyItems = (version.history || []).map((h) => ({
      version: version.version_number,
      revision_date: h.history_date ? new Date(h.history_date).toISOString().slice(0, 10) : '',
      changed_by: picNames.join(', ') || app.pic?.name || divisionName,
      summary: [h.title?.trim(), h.description?.trim()].filter(Boolean).join(' — ')
    }));
    if (historyItems.length > 0) {
      documentMetadata.application_revision_history = historyItems;
    }

    return {
      app,
      version,
      documentMetadata
    };
  }

  /**
   * Saves a binary buffer (`.docx` SDD/UAT or `.zip` drawio bundle) into Section 10
   * (`application_documents`) with streaming SHA-256 fingerprint calculation.
   */
  static async saveBufferAsSection10Document(params: {
    appId: string;
    versionId: string;
    versionNumber: string;
    documentName: string;
    category: 'FSD' | 'UAT' | 'ARCHITECTURE' | 'OTHER';
    originalFileName: string;
    summary: string | null;
    buffer: Buffer;
  }) {
    const { appId, versionId, versionNumber, documentName, category, originalFileName, summary, buffer } = params;

    const destDir = path.join(
      process.cwd(),
      'storage',
      'private',
      'applications',
      appId,
      'versions',
      versionId,
      'documents'
    );
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const ext = path.extname(originalFileName).toLowerCase().replace('.', '') || 'docx';
    const diskFilename = `${Date.now()}-${crypto.randomUUID().substring(0, 8)}.${ext}`;
    const fullDiskPath = path.join(destDir, diskFilename);

    await fs.promises.writeFile(fullDiskPath, buffer);
    const fileHash = await calculateFileHash(fullDiskPath);
    const relativeFilePath = `/storage/private/applications/${appId}/versions/${versionId}/documents/${diskFilename}`;

    const existing = await prisma.application_documents.findFirst({
      where: {
        application_version_id: versionId,
        document_name: documentName,
        category
      }
    });

    const doc = existing
      ? await prisma.application_documents.update({
          where: { id: existing.id },
          data: {
            version_number: versionNumber,
            summary: summary ?? existing.summary,
            file_name: originalFileName,
            file_path: relativeFilePath,
            file_hash: fileHash,
            file_extension: ext,
            file_size: BigInt(buffer.length),
            last_updated: new Date()
          }
        })
      : await prisma.application_documents.create({
          data: {
            application_version_id: versionId,
            document_name: documentName,
            category,
            version_number: versionNumber,
            summary,
            file_name: originalFileName,
            file_path: relativeFilePath,
            file_hash: fileHash,
            file_extension: ext,
            file_size: BigInt(buffer.length)
          }
        });

    return ApplicationMapper.toDocumentDto(doc);
  }

  /**
   * Downloads SDD.docx, UAT.docx, and optional .drawio.zip from the Python Sidecar
   * and persists each into Section 10 with SHA-256 verification.
   */
  static async downloadAndSaveSidecarArtifacts(params: {
    baseUrl: string;
    jobId: string;
    appId: string;
    versionId: string;
    versionNumber: string;
    applicationName: string;
    documentType: 'SDD' | 'UAT' | 'BOTH';
    includeDrawioBundle: boolean;
    diagramsUrl?: string | null;
    appSummary: string | null;
    drawioSummary: string;
    timeoutMs?: number;
  }): Promise<any[]> {
    const {
      baseUrl,
      jobId,
      appId,
      versionId,
      versionNumber,
      applicationName,
      documentType,
      includeDrawioBundle,
      diagramsUrl,
      appSummary,
      drawioSummary,
      timeoutMs = 30_000
    } = params;

    const savedDocuments: any[] = [];
    const cleanAppSlug = applicationName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const encodedJobId = encodeURIComponent(jobId);

    if (documentType === 'SDD' || documentType === 'BOTH') {
      const sddResp = await fetch(`${baseUrl}/documents/jobs/${encodedJobId}/download?doc_type=SDD`, {
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (sddResp.ok) {
        const buf = Buffer.from(await sddResp.arrayBuffer());
        savedDocuments.push(
          await this.saveBufferAsSection10Document({
            appId,
            versionId,
            versionNumber,
            documentName: `Solution Design Document (SDD) - ${applicationName}`.slice(0, 150),
            category: 'FSD',
            originalFileName: `SDD_${cleanAppSlug}_v${versionNumber}.docx`,
            summary: appSummary,
            buffer: buf
          })
        );
      }
    }

    if (documentType === 'UAT' || documentType === 'BOTH') {
      const uatQuery = documentType === 'BOTH' ? '?doc_type=UAT' : '';
      const uatResp = await fetch(`${baseUrl}/documents/jobs/${encodedJobId}/download${uatQuery}`, {
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (uatResp.ok) {
        const buf = Buffer.from(await uatResp.arrayBuffer());
        savedDocuments.push(
          await this.saveBufferAsSection10Document({
            appId,
            versionId,
            versionNumber,
            documentName: `Dokumen User Acceptance Testing (UAT) - ${applicationName}`.slice(0, 150),
            category: 'UAT',
            originalFileName: `UAT_${cleanAppSlug}_v${versionNumber}.docx`,
            summary: appSummary ? `Skenario pengujian UAT — ${appSummary}` : null,
            buffer: buf
          })
        );
      }
    }

    if (includeDrawioBundle && diagramsUrl) {
      try {
        const drawioResp = await fetch(`${baseUrl}/documents/jobs/${encodedJobId}/diagrams`, {
          signal: AbortSignal.timeout(timeoutMs)
        });
        if (drawioResp.ok) {
          const buf = Buffer.from(await drawioResp.arrayBuffer());
          savedDocuments.push(
            await this.saveBufferAsSection10Document({
              appId,
              versionId,
              versionNumber,
              documentName: `Paket Editable Activity Diagrams (.drawio) - ${applicationName}`.slice(0, 150),
              category: 'ARCHITECTURE',
              originalFileName: `Activity_Diagrams_${cleanAppSlug}_v${versionNumber}.zip`,
              summary: drawioSummary,
              buffer: buf
            })
          );
        }
      } catch {
        // Optional bonus bundle
      }
    }

    return savedDocuments;
  }

  /**
   * Saves a PNG image buffer to a public version folder and computes its SHA-256 hash.
   */
  static async savePublicImageBuffer(
    appId: string,
    versionId: string,
    subFolder: 'role-usecases' | 'flows' | 'screens' | 'architecture-diagrams',
    prefix: string,
    buffer: Buffer,
    fallbackName = 'diagram'
  ): Promise<{ relativeUrl: string; fileName: string; fileSize: bigint; fileHash: string } | null> {
    if (!buffer || buffer.length === 0) return null;

    const destDir = path.join(
      process.cwd(),
      'storage',
      'public',
      'applications',
      appId,
      'versions',
      versionId,
      subFolder
    );
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    const safePrefix =
      prefix
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || fallbackName;
    const diskFilename = `${Date.now()}-${crypto.randomUUID().substring(0, 8)}-${safePrefix}.png`;
    const fullPath = path.join(destDir, diskFilename);

    await fs.promises.writeFile(fullPath, buffer);
    const fileHash = await calculateFileHash(fullPath);

    return {
      relativeUrl: `/storage/public/applications/${appId}/versions/${versionId}/${subFolder}/${diskFilename}`,
      fileName: `${safePrefix}.png`,
      fileSize: BigInt(buffer.length),
      fileHash
    };
  }

  /**
   * Saves a base64 PNG image to a public version folder and computes its SHA-256 hash.
   */
  private static async savePublicPngFromBase64(
    appId: string,
    versionId: string,
    subFolder: 'role-usecases' | 'flows' | 'architecture-diagrams',
    prefix: string,
    pngBase64: string
  ): Promise<{ relativeUrl: string; fileName: string; fileSize: bigint; fileHash: string } | null> {
    if (!pngBase64 || !pngBase64.trim()) return null;
    try {
      const buf = Buffer.from(pngBase64.trim(), 'base64');
      return await this.savePublicImageBuffer(appId, versionId, subFolder, prefix, buf, 'diagram');
    } catch {
      return null;
    }
  }

  private static readonly MATCH_STOPWORDS = new Set([
    'dan', 'atau', 'yang', 'oleh', 'untuk', 'dari', 'pada', 'dengan', 'dalam', 'secara',
    'the', 'and', 'for', 'with', 'from', 'of', 'to', 'in', 'by', 'on',
    'activity', 'diagram', 'alur', 'proses', 'fitur', 'sistem', 'aplikasi', 'data'
  ]);

  private static tokenizeForFeatureMatch(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2 && !this.MATCH_STOPWORDS.has(w));
  }

  private static tokensMatch(a: string, b: string): number {
    if (a === b) return 1.0;
    const minLen = Math.min(a.length, b.length);
    if (minLen >= 4 && (a.includes(b) || b.includes(a))) {
      return 0.75;
    }
    return 0;
  }

  /**
   * Selects the best matching feature for an activity diagram or UI screen
   * using exact match, substring containment, and IDF-weighted token similarity
   * instead of naive first-word matching.
   */
  static findBestMatchingFeature<T extends { id: string; feature_name: string }>(
    queryText: string,
    features: T[],
    fallbackIndex = 0
  ): T {
    const normQuery = queryText
      .toLowerCase()
      .replace(/^activity\s+diagram\s*:\s*/i, '')
      .replace(/[^a-z0-9\s]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!normQuery || features.length === 1) {
      return features[fallbackIndex % features.length];
    }

    const queryTokens = this.tokenizeForFeatureMatch(normQuery);
    const featureTokenSets = features.map((f) => ({
      feature: f,
      normName: f.feature_name
        .toLowerCase()
        .replace(/[^a-z0-9\s]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      tokens: this.tokenizeForFeatureMatch(f.feature_name)
    }));

    // Compute document frequency per token so common words ("peserta", "admin", "event")
    // have lower weight than distinctive words ("scrutineering", "verifikasi", "manajemen").
    const docFreq = new Map<string, number>();
    for (const item of featureTokenSets) {
      const unique = new Set(item.tokens);
      for (const tok of unique) {
        docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
      }
    }

    let bestFeature: T | null = null;
    let bestScore = 0;

    for (const item of featureTokenSets) {
      if (item.normName === normQuery) {
        return item.feature;
      }

      let score = 0;
      if (item.normName.includes(normQuery) || normQuery.includes(item.normName)) {
        const lenRatio =
          Math.min(item.normName.length, normQuery.length) /
          Math.max(item.normName.length, normQuery.length, 1);
        score += 50 + lenRatio * 20;
      }

      let matchedWeight = 0;
      let totalQueryWeight = 0;
      for (const qt of queryTokens) {
        let bestTokSim = 0;
        let matchedFt = qt;
        for (const ft of item.tokens) {
          const sim = this.tokensMatch(qt, ft);
          if (sim > bestTokSim) {
            bestTokSim = sim;
            matchedFt = ft;
          }
        }
        const df = docFreq.get(matchedFt) || docFreq.get(qt) || 1;
        const idf = Math.log((features.length + 1) / (df + 0.5)) + 1;
        totalQueryWeight += idf;
        if (bestTokSim > 0) {
          matchedWeight += bestTokSim * idf;
        }
      }

      if (matchedWeight > 0 && totalQueryWeight > 0) {
        const precision = matchedWeight / totalQueryWeight;
        const recallDenom = Math.max(item.tokens.length, 1);
        let reverseMatches = 0;
        for (const ft of item.tokens) {
          if (queryTokens.some((qt) => this.tokensMatch(qt, ft) > 0)) {
            reverseMatches++;
          }
        }
        const recall = reverseMatches / recallDenom;
        score += matchedWeight * 10 + (precision + recall) * 15;
      }

      if (score > bestScore) {
        bestScore = score;
        bestFeature = item.feature;
      }
    }

    return bestFeature || features[fallbackIndex % features.length];
  }

  /**
   * Finds an existing record whose name is lexically equivalent (exact, normalized
   * substring >= 5 chars with length ratio >= 0.75, or unique-token Dice similarity >= threshold)
   * so SMART_MERGE reuses existing rows instead of appending near-duplicate variants.
   * shortcut: token/substring heuristic (no embeddings); guarded by length ratio >= 0.75 so short names do not swallow more specific ones.
   */
  static findSimilarByName<T>(
    name: string,
    items: T[],
    getName: (item: T) => string,
    threshold = 0.72
  ): T | null {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const targetNorm = norm(name);
    if (!targetNorm) return null;
    const targetTokens = Array.from(new Set(this.tokenizeForFeatureMatch(targetNorm)));

    let bestItem: T | null = null;
    let bestScore = 0;

    for (const item of items) {
      const candNorm = norm(getName(item));
      if (!candNorm) continue;
      if (candNorm === targetNorm) return item;

      let score = 0;
      const minLen = Math.min(targetNorm.length, candNorm.length);
      const maxLen = Math.max(targetNorm.length, candNorm.length, 1);
      if (minLen >= 5 && (candNorm.includes(targetNorm) || targetNorm.includes(candNorm))) {
        const lenRatio = minLen / maxLen;
        if (lenRatio >= 0.75) {
          score = Math.max(score, lenRatio);
        }
      }

      const candTokens = Array.from(new Set(this.tokenizeForFeatureMatch(candNorm)));
      if (targetTokens.length > 0 && candTokens.length > 0) {
        let matched = 0;
        for (const t of targetTokens) {
          if (candTokens.some((c) => this.tokensMatch(t, c) > 0)) matched++;
        }
        const dice = (2 * matched) / (targetTokens.length + candTokens.length);
        score = Math.max(score, dice);
      }

      if (score >= threshold && score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }

    return bestItem;
  }

  private static mapRequirementToTechCategory(reqName: string, reqDetail: string): string {
    const combined = `${reqName} ${reqDetail}`.toLowerCase();
    if (combined.includes('database') || combined.includes('mysql') || combined.includes('postgres') || combined.includes('mongo') || combined.includes('redis') || combined.includes('sqlite')) {
      return 'DATABASE';
    }
    if (combined.includes('react') || combined.includes('vue') || combined.includes('nuxt') || combined.includes('next') || combined.includes('tailwind') || combined.includes('frontend') || combined.includes('ui')) {
      return 'FRONTEND';
    }
    if (combined.includes('docker') || combined.includes('ci/cd') || combined.includes('kubernetes') || combined.includes('nginx') || combined.includes('devops')) {
      return 'DEVOPS';
    }
    if (combined.includes('cloud') || combined.includes('aws') || combined.includes('gcp') || combined.includes('external') || combined.includes('storage') || combined.includes('infra')) {
      return 'INFRASTRUCTURE';
    }
    return 'BACKEND';
  }

  /**
   * Synchronizes Contract B JSON + rendered PNG diagrams into KMS MySQL tables
   * (Sections 1, 3, 4, 5, 6 [+ERD gallery], and 7) using zero additional LLM tokens.
   */
  static async applyContractBToDatabase(params: {
    appId: string;
    versionId: string;
    contractB: any;
    renderedDiagrams: any;
    repositories: AutoDocRepoInput[];
    mergeMode: 'SMART_MERGE' | 'OVERWRITE';
  }) {
    const { appId, versionId, contractB, renderedDiagrams, repositories, mergeMode } = params;
    const isOverwrite = mergeMode === 'OVERWRITE';

    // 1. Pre-save all rendered PNG files to disk before opening DB transaction
    const useCasePng = await this.savePublicPngFromBase64(
      appId,
      versionId,
      'role-usecases',
      'use-case-diagram',
      renderedDiagrams?.use_case_diagram_png_base64
    );

    const archPng = await this.savePublicPngFromBase64(
      appId,
      versionId,
      'architecture-diagrams',
      'system-architecture',
      renderedDiagrams?.system_architecture_png_base64
    );

    const erdPng = await this.savePublicPngFromBase64(
      appId,
      versionId,
      'architecture-diagrams',
      'database-erd-schema',
      renderedDiagrams?.erd_diagram_png_base64
    );

    const integrationPng = await this.savePublicPngFromBase64(
      appId,
      versionId,
      'architecture-diagrams',
      'component-integration',
      renderedDiagrams?.component_integration_png_base64
    );

    const businessFlowPng = await this.savePublicPngFromBase64(
      appId,
      versionId,
      'flows',
      'business-process-flow',
      renderedDiagrams?.business_process_flow_png_base64
    );

    const activityPngs: Array<{
      activityName: string;
      featureName: string | null;
      actor: string;
      description: string;
      saved: { relativeUrl: string; fileName: string; fileSize: bigint; fileHash: string };
    }> = [];

    for (const act of renderedDiagrams?.activity_diagrams || []) {
      if (act?.png_base64) {
        const saved = await this.savePublicPngFromBase64(
          appId,
          versionId,
          'flows',
          act.activity_name || 'activity-flow',
          act.png_base64
        );
        if (saved) {
          activityPngs.push({
            activityName: act.activity_name || 'Activity Diagram',
            featureName: typeof act.feature_name === 'string' && act.feature_name.trim() ? act.feature_name.trim() : null,
            actor: act.actor || 'User',
            description: Array.isArray(act.steps) && act.steps.length > 0
              ? act.steps.map((s: string, idx: number) => `${idx + 1}. ${s}`).join('\n')
              : act.description || '',
            saved
          });
        }
      }
    }

    // 2. Execute atomic Prisma transaction across Sections 1, 3, 4, 5, 6, 7
    return await prisma.$transaction(async (tx) => {
      await VersionHelper.verifyEditableVersion(appId, versionId, tx, true);
      const summaryCounts = {
        about_updated: false,
        links_added: 0,
        roles_added: 0,
        use_case_diagrams_added: 0,
        features_added: 0,
        flows_added: 0,
        screens_preserved: 0,
        architecture_layers_added: 0,
        architecture_diagrams_added: 0,
        tech_stacks_added: 0
      };

      // Section 1: About
      const appDesc = (contractB?.app_description || '').trim();
      const bizFlowDesc = (contractB?.business_flow_description || '').trim();
      const userRolesList: Array<{ role_name: string; description: string }> = contractB?.user_roles || [];
      const targetUserText = userRolesList
        .map((r) => `${r.role_name}: ${r.description}`)
        .join(' | ')
        .slice(0, 1000) || 'Pengguna Internal & Eksternal Aplikasi';

      if (appDesc) {
        summaryCounts.about_updated = await syncAboutSection(
          tx,
          versionId,
          {
            overview: appDesc,
            objective: bizFlowDesc,
            targetUser: targetUserText
          },
          isOverwrite
        );
      }

      // Section 3: Links (2-way sync for monorepo/multi-repo URLs)
      if (repositories.length > 0) {
        const existingLinks = await tx.application_links.findMany({
          where: { application_version_id: versionId }
        });
        const existingUrlSet = new Set(existingLinks.map((l) => l.url.trim().toLowerCase()));

        for (const repo of repositories) {
          const cleanUrl = repo.repo_url.trim();
          if (cleanUrl && !existingUrlSet.has(cleanUrl.toLowerCase())) {
            await tx.application_links.create({
              data: {
                application_version_id: versionId,
                link_type: 'REPOSITORY',
                label: `Repository ${repo.repo_tag || 'Source Code'}`.slice(0, 100),
                url: cleanUrl.slice(0, 255)
              }
            });
            existingUrlSet.add(cleanUrl.toLowerCase());
            summaryCounts.links_added++;
          }
        }
      }

      // Section 4: Roles and use case diagram
      if (isOverwrite && userRolesList.length > 0) {
        await tx.application_roles.deleteMany({ where: { application_version_id: versionId } });
      }

      const existingRoles = await tx.application_roles.findMany({
        where: { application_version_id: versionId }
      });
      const roleNameMap = new Map<string, string>();
      for (const r of existingRoles) {
        roleNameMap.set(r.role_name.trim().toLowerCase(), r.id);
      }

      for (const r of userRolesList) {
        const rName = (r.role_name || '').trim();
        if (!rName) continue;
        const key = rName.toLowerCase();
        const existingRoleEntry =
          roleNameMap.has(key) ||
          this.findSimilarByName(
            rName,
            Array.from(roleNameMap.keys()),
            (k) => k,
            0.8
          );
        if (!existingRoleEntry) {
          const accessLevel = key.includes('admin') || key.includes('super')
            ? 'Full Access'
            : key.includes('approv') || key.includes('manager') || key.includes('lead')
              ? 'Review & Approval'
              : 'Standard User Access';
          const createdRole = await tx.application_roles.create({
            data: {
              application_version_id: versionId,
              role_name: rName.slice(0, 100),
              access_level: accessLevel,
              description: r.description || null
            }
          });
          roleNameMap.set(key, createdRole.id);
          summaryCounts.roles_added++;
        }
      }

      if (useCasePng) {
        if (isOverwrite) {
          await tx.application_role_attachments.deleteMany({
            where: { application_version_id: versionId, title: 'Use Case Diagram (Auto-Generated)' }
          });
        }
        const existingUc = await tx.application_role_attachments.findFirst({
          where: { application_version_id: versionId, title: 'Use Case Diagram (Auto-Generated)' }
        });
        if (!existingUc) {
          await tx.application_role_attachments.create({
            data: {
              application_version_id: versionId,
              title: 'Use Case Diagram (Auto-Generated)',
              file_name: useCasePng.fileName,
              file_url: useCasePng.relativeUrl,
              mime_type: 'image/png',
              file_size: useCasePng.fileSize,
              file_hash: useCasePng.fileHash
            }
          });
          summaryCounts.use_case_diagrams_added++;
        }
      }

      // Section 5: Features, role access, and activity flow diagrams
      const featureReqs: Array<{ feature_name: string; description: string }> =
        contractB?.feature_requirements || [];
      const useCases: Array<{
        use_case_id: string;
        actor: string;
        description: string;
        acceptance_criteria: string[];
      }> = contractB?.use_cases || [];

      // Preserve existing UI mockup screenshots (`feature_screens`) before OVERWRITE
      // cascades `application_features`, since source code analysis never produces UI mockups.
      const preservedScreens =
        isOverwrite && featureReqs.length > 0
          ? await tx.feature_screens.findMany({
              where: { feature: { application_version_id: versionId } },
              include: { feature: { select: { feature_name: true } } },
              orderBy: { created_at: 'asc' }
            })
          : [];

      if (isOverwrite && featureReqs.length > 0) {
        await tx.application_features.deleteMany({ where: { application_version_id: versionId } });
      }

      const existingFeatures = await tx.application_features.findMany({
        where: { application_version_id: versionId },
        include: { flows: true }
      });
      const featureMap = new Map<string, { id: string; feature_name: string }>();
      for (const f of existingFeatures) {
        featureMap.set(f.feature_name.trim().toLowerCase(), { id: f.id, feature_name: f.feature_name });
      }

      // Assign each Use Case to its single best-matching feature (prevents generic words
      // like "admin" or "peserta" from leaking acceptance criteria into unrelated features).
      const featureCandidates = featureReqs
        .map((f, idx) => ({ id: String(idx), feature_name: (f.feature_name || '').trim() }))
        .filter((f) => f.feature_name.length > 0);
      const ucsByFeatureIdx = new Map<string, typeof useCases>();
      if (featureCandidates.length > 0) {
        for (const uc of useCases) {
          const ucQuery = `${uc.description || ''} ${(uc.acceptance_criteria || []).slice(0, 2).join(' ')}`;
          const bestFeat = this.findBestMatchingFeature(ucQuery, featureCandidates, 0);
          const list = ucsByFeatureIdx.get(bestFeat.id) || [];
          list.push(uc);
          ucsByFeatureIdx.set(bestFeat.id, list);
        }
      }

      for (let fIdx = 0; fIdx < featureReqs.length; fIdx++) {
        const feat = featureReqs[fIdx];
        const fName = (feat.feature_name || '').trim();
        if (!fName) continue;
        const key = fName.toLowerCase();

        const matchedUcs = ucsByFeatureIdx.get(String(fIdx)) || [];

        const existingFeat =
          featureMap.get(key) ||
          this.findSimilarByName(fName, Array.from(featureMap.values()), (f) => f.feature_name, 0.72);
        let featureId = existingFeat?.id;
        if (!featureId) {
          const criteriaNotes = matchedUcs
            .flatMap((uc) => uc.acceptance_criteria || [])
            .slice(0, 4);
          const fullDesc = criteriaNotes.length > 0
            ? `${feat.description}\n\nKriteria Penerimaan:\n${criteriaNotes.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
            : feat.description;

          const createdFeat = await tx.application_features.create({
            data: {
              application_version_id: versionId,
              feature_name: fName.slice(0, 150),
              description: fullDesc,
              last_updated: new Date()
            }
          });
          featureId = createdFeat.id;
          featureMap.set(key, { id: createdFeat.id, feature_name: createdFeat.feature_name });
          summaryCounts.features_added++;
        }

        // Link roles to feature
        const matchedRoleIds = new Set<string>();
        for (const uc of matchedUcs) {
          const actorKey = (uc.actor || '').trim().toLowerCase();
          for (const [rKey, rId] of roleNameMap.entries()) {
            if (rKey.includes(actorKey) || actorKey.includes(rKey)) {
              matchedRoleIds.add(rId);
            }
          }
        }
        if (matchedRoleIds.size === 0 && roleNameMap.size > 0) {
          // Fallback: link first role if no explicit lexical match
          const firstRoleId = roleNameMap.values().next().value;
          if (firstRoleId) matchedRoleIds.add(firstRoleId);
        }

        if (matchedRoleIds.size > 0) {
          await tx.role_feature_access.createMany({
            data: Array.from(matchedRoleIds).map((rId) => ({
              role_id: rId,
              feature_id: featureId!
            })),
            skipDuplicates: true
          });
        }
      }

      // Attach Activity Diagrams, Business Process Flow, & re-attach preserved UI screens
      const allFeaturesList = Array.from(featureMap.values());
      if (allFeaturesList.length > 0) {
        if (preservedScreens.length > 0) {
          for (const scr of preservedScreens) {
            const hintText = `${scr.feature?.feature_name || ''} ${scr.screen_name}`;
            const matchedFeat = this.findBestMatchingFeature(hintText, allFeaturesList, 0);

            await tx.feature_screens.create({
              data: {
                feature_id: matchedFeat.id,
                screen_name: scr.screen_name,
                description: scr.description,
                image_url: scr.image_url
              }
            });
            summaryCounts.screens_preserved++;
          }
        }

        if (businessFlowPng) {
          const primaryFeat = allFeaturesList[0];
          const existingFlow = await tx.feature_flows.findFirst({
            where: { feature_id: primaryFeat.id, flow_name: 'Alur Proses Bisnis End-to-End' }
          });
          if (!existingFlow) {
            await tx.feature_flows.create({
              data: {
                feature_id: primaryFeat.id,
                flow_name: 'Alur Proses Bisnis End-to-End',
                flow_type: 'FLOWCHART',
                preview_url: businessFlowPng.relativeUrl,
                description: bizFlowDesc || 'Alur proses bisnis aplikasi secara end-to-end.'
              }
            });
            summaryCounts.flows_added++;
          }
        }

        for (let i = 0; i < activityPngs.length; i++) {
          const act = activityPngs[i];
          const matchedFeat =
            (act.featureName
              ? allFeaturesList.find((f) => f.feature_name.trim().toLowerCase() === act.featureName!.toLowerCase()) ||
                this.findSimilarByName(act.featureName, allFeaturesList, (f) => f.feature_name, 0.72)
              : null) ||
            this.findBestMatchingFeature(
              [act.featureName, act.activityName].filter(Boolean).join(' '),
              allFeaturesList,
              i
            );

          const flowTitle = `Activity Diagram: ${act.activityName}`.slice(0, 150);
          const existingActFlow = await tx.feature_flows.findFirst({
            where: { feature_id: matchedFeat.id, flow_name: flowTitle }
          });
          if (!existingActFlow) {
            await tx.feature_flows.create({
              data: {
                feature_id: matchedFeat.id,
                flow_name: flowTitle,
                flow_type: 'FLOWCHART',
                preview_url: act.saved.relativeUrl,
                description: act.description
              }
            });
            summaryCounts.flows_added++;
          }
        }
      }

      // Section 6: Architecture layers and diagrams gallery
      const sysReqs: Array<{ name: string; detail: string }> = contractB?.system_requirements || [];

      if (isOverwrite && sysReqs.length > 0) {
        await tx.application_architecture_layers.deleteMany({
          where: { application_version_id: versionId }
        });
      }

      const existingLayers = await tx.application_architecture_layers.findMany({
        where: { application_version_id: versionId },
        orderBy: { layer_order: 'asc' }
      });

      if (existingLayers.length === 0 && sysReqs.length > 0) {
        const layersToCreate = sysReqs.map((req, idx) => ({
          application_version_id: versionId,
          layer_order: idx + 1,
          layer_name: req.name.slice(0, 100),
          layer_type: this.mapRequirementToTechCategory(req.name, req.detail),
          description: req.detail
        }));
        await tx.application_architecture_layers.createMany({ data: layersToCreate });
        summaryCounts.architecture_layers_added += layersToCreate.length;
      }

      // Save System Architecture, ERD (Database Schema), & Component Integration diagrams to Tab 6 Gallery
      const archDiagramEntries: Array<{
        type: 'SYSTEM_ARCHITECTURE' | 'ERD' | 'COMPONENT_INTEGRATION';
        title: string;
        png: { relativeUrl: string; fileName: string; fileSize: bigint; fileHash: string } | null;
      }> = [
        {
          type: 'SYSTEM_ARCHITECTURE',
          title: 'System Architecture Diagram (Auto-Generated)',
          png: archPng
        },
        {
          type: 'ERD',
          title: 'Entity Relationship Diagram / Skema Database (Auto-Generated)',
          png: erdPng
        },
        {
          type: 'COMPONENT_INTEGRATION',
          title: 'Component Integration Diagram (Auto-Generated)',
          png: integrationPng
        }
      ];

      for (const entry of archDiagramEntries) {
        if (!entry.png) continue;
        if (isOverwrite) {
          await tx.application_architecture_diagrams.deleteMany({
            where: {
              application_version_id: versionId,
              diagram_type: entry.type,
              title: entry.title
            }
          });
        }
        const existingDiag = await tx.application_architecture_diagrams.findFirst({
          where: {
            application_version_id: versionId,
            diagram_type: entry.type,
            title: entry.title
          }
        });
        if (!existingDiag) {
          await tx.application_architecture_diagrams.create({
            data: {
              application_version_id: versionId,
              diagram_type: entry.type,
              title: entry.title,
              file_name: entry.png.fileName,
              file_url: entry.png.relativeUrl,
              mime_type: 'image/png',
              file_size: entry.png.fileSize,
              file_hash: entry.png.fileHash
            }
          });
          summaryCounts.architecture_diagrams_added++;
        }
      }

      // Section 7: Technology stack
      if (isOverwrite && sysReqs.length > 0) {
        await tx.application_technology_stack.deleteMany({
          where: { application_version_id: versionId }
        });
      }

      const existingTech = await tx.application_technology_stack.findMany({
        where: { application_version_id: versionId }
      });
      const existingTechList = existingTech.map((t) => ({
        category: t.category,
        technology_name: t.technology_name
      }));

      for (const req of sysReqs) {
        const category = this.mapRequirementToTechCategory(req.name, req.detail);
        const techName = (req.detail || req.name).slice(0, 100);
        const dupTech = this.findSimilarByName(
          techName,
          existingTechList.filter((t) => t.category.toUpperCase() === category.toUpperCase()),
          (t) => t.technology_name,
          0.75
        );
        if (!dupTech) {
          await tx.application_technology_stack.create({
            data: {
              application_version_id: versionId,
              category,
              technology_name: techName,
              value: req.name
            }
          });
          existingTechList.push({ category, technology_name: techName });
          summaryCounts.tech_stacks_added++;
        }
      }

      return summaryCounts;
    }, { timeout: 30000 });
  }
}

export default AutoDocHelper;
