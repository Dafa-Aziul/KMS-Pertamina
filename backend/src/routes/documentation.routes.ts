import express, { Router } from 'express';
import { DocumentationController } from '@/controllers/documentation.controller';
import { AutoDocController } from '@/controllers/auto-doc.controller';
import { SoldesImportController } from '@/controllers/soldes-import.controller';
import { KmsDocExportController } from '@/controllers/kms-doc-export.controller';
import { MindmapController } from '@/controllers/mindmap.controller';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import {
  uploadImage,
  uploadDocument,
  uploadRoleUseCaseFiles,
  uploadArchitectureDiagramFiles,
  uploadSoldesTemp
} from '@/middlewares/upload.middleware';
import {
  searchComputeLimiter,
  standardReadLimiter,
  standardWriteLimiter,
  uploadHeavyLimiter
} from '@/middlewares/rate-limit.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router({ mergeParams: true });

router.use(requireResourceAccess('application'));

// Bulk read & mindmap
router.get(
  '/sections',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.getAllSections
);

router.get(
  '/mindmap',
  searchComputeLimiter,
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  MindmapController.getMindmap
);

// Section 1: About
router.post(
  '/about',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ABOUT_EDIT),
  DocumentationController.upsertAbout
);

router.put(
  '/about',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ABOUT_EDIT),
  DocumentationController.upsertAbout
);

// Section 2: Information
router.post(
  '/information',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_INFO_EDIT),
  DocumentationController.upsertInformation
);

router.put(
  '/information',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_INFO_EDIT),
  DocumentationController.upsertInformation
);

// Section 3: Links
router.post(
  '/links',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_LINKS_EDIT),
  DocumentationController.createLink
);

router.put(
  '/links',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_LINKS_EDIT),
  DocumentationController.replaceLinks
);

router.delete(
  '/links/:linkId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_LINKS_EDIT),
  DocumentationController.deleteLink
);

// Section 4: Roles
router.put(
  '/roles',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.replaceRoles
);

router.post(
  '/roles',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.createRole
);

router.delete(
  '/roles/:roleId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.deleteRole
);

router.get(
  '/role-usecases',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.listRoleUseCases
);

router.post(
  '/role-usecases',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  uploadRoleUseCaseFiles.array('files', 10),
  DocumentationController.uploadRoleUseCases
);

router.delete(
  '/role-usecases/:attachmentId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.deleteRoleUseCase
);

// Section 5: Features, flows, & screens
router.post(
  '/features',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.createFeature
);

router.put(
  '/features/:featureId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.updateFeature
);

router.delete(
  '/features/:featureId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.deleteFeature
);

// Feature flows
router.post(
  '/features/:featureId/flows',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  uploadImage('version-flow').single('image'),
  DocumentationController.addFeatureFlow
);

router.delete(
  '/features/:featureId/flows/:flowId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.deleteFeatureFlow
);

// Feature screens
router.post(
  '/features/:featureId/screens',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  uploadImage('version-screen').single('image'),
  DocumentationController.addFeatureScreen
);

router.delete(
  '/features/:featureId/screens/:screenId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.deleteFeatureScreen
);

// Section 6: Architecture layers
router.post(
  '/architecture',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.createArchitectureLayer
);

router.put(
  '/architecture',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.replaceArchitecture
);

router.delete(
  '/architecture/:layerId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.deleteArchitectureLayer
);

router.get(
  '/architecture-diagrams',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.listArchitectureDiagrams
);

router.post(
  '/architecture-diagrams',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  uploadArchitectureDiagramFiles.array('files', 10),
  DocumentationController.uploadArchitectureDiagrams
);

router.delete(
  '/architecture-diagrams/:diagramId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.deleteArchitectureDiagram
);

// Section 7: Technology stack
router.post(
  '/tech-stacks',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_TECH_EDIT),
  DocumentationController.createTechStack
);

router.put(
  '/tech-stacks',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_TECH_EDIT),
  DocumentationController.replaceTechStack
);

router.delete(
  '/tech-stacks/:techId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_TECH_EDIT),
  DocumentationController.deleteTechStack
);

// Section 8: Development history
router.post(
  '/history',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_HISTORY_EDIT),
  DocumentationController.createHistory
);

router.put(
  '/history',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_HISTORY_EDIT),
  DocumentationController.replaceHistory
);

router.delete(
  '/history/:historyId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_HISTORY_EDIT),
  DocumentationController.deleteHistory
);

// Section 9: Team developers
router.post(
  '/team',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_TEAM_EDIT),
  DocumentationController.createTeamMember
);

router.put(
  '/team',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_TEAM_EDIT),
  DocumentationController.replaceTeam
);

router.delete(
  '/team/:memberId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_TEAM_EDIT),
  DocumentationController.deleteTeamMember
);

// Section 10: Documents
router.get(
  '/documents',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.listDocuments
);

router.post(
  '/documents',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_UPLOAD),
  uploadDocument.single('file'),
  DocumentationController.uploadDocument
);

router.get(
  '/documents/:docId/download',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.downloadDocument
);

router.post(
  '/documents/auto-generate',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_UPLOAD),
  express.json({ limit: '200mb' }),
  AutoDocController.startAutoGenerateDocument
);

router.get(
  '/documents/auto-generate/:jobId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_UPLOAD),
  AutoDocController.getAutoGenerateJobStatus
);

// Flow 1: Upload SolDes (.docx / .pdf) -> Preview & Selective Apply (10 Sections)
router.post(
  '/soldes/parse',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_UPLOAD),
  uploadSoldesTemp.single('file'),
  SoldesImportController.startSoldesParse
);

router.get(
  '/soldes/parse/:jobId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  SoldesImportController.getSoldesParseStatus
);

router.post(
  '/soldes/apply',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_UPLOAD),
  SoldesImportController.applySoldesImport
);

// Flow 2: 10 Sections KMS -> Generate SDD / UAT .docx (DRAFT attach + PUBLISHED read-only export)
router.post(
  '/documents/generate-from-sections',
  uploadHeavyLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  KmsDocExportController.startGenerateFromSections
);

router.get(
  '/documents/generate-from-sections/:jobId',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  KmsDocExportController.getGenerateFromSectionsStatus
);

router.get(
  '/documents/generate-from-sections/:jobId/download',
  standardReadLimiter,
  requirePermission(PERMISSIONS.VERSION_VIEW),
  KmsDocExportController.downloadGeneratedExport
);

router.delete(
  '/documents/:docId',
  standardWriteLimiter,
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_DELETE),
  DocumentationController.deleteDocument
);

export default router;
