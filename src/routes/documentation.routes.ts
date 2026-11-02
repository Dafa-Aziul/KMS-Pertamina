import { Router } from 'express';
import { DocumentationController } from '@/controllers/documentation.controller';
import { MindmapController } from '@/controllers/mindmap.controller';
import { requirePermission } from '@/middlewares/permission.middleware';
import { requireResourceAccess } from '@/middlewares/resource.middleware';
import { uploadImage, uploadDocument } from '@/middlewares/upload.middleware';
import { PERMISSIONS } from '@/constants/permissions';

const router = Router({ mergeParams: true });

router.use(requireResourceAccess('application'));

// Bulk read & mindmap
router.get(
  '/sections',
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.getAllSections
);

router.get(
  '/mindmap',
  requirePermission(PERMISSIONS.APPLICATION_VIEW),
  MindmapController.getMindmap
);

// Section 1: About
router.post(
  '/about',
  requirePermission(PERMISSIONS.DOC_SECTION_ABOUT_EDIT),
  DocumentationController.upsertAbout
);

router.put(
  '/about',
  requirePermission(PERMISSIONS.DOC_SECTION_ABOUT_EDIT),
  DocumentationController.upsertAbout
);

// Section 2: Information
router.post(
  '/information',
  requirePermission(PERMISSIONS.DOC_SECTION_INFO_EDIT),
  DocumentationController.upsertInformation
);

router.put(
  '/information',
  requirePermission(PERMISSIONS.DOC_SECTION_INFO_EDIT),
  DocumentationController.upsertInformation
);

// Section 3: Links
router.post(
  '/links',
  requirePermission(PERMISSIONS.DOC_SECTION_LINKS_EDIT),
  DocumentationController.createLink
);

router.put(
  '/links',
  requirePermission(PERMISSIONS.DOC_SECTION_LINKS_EDIT),
  DocumentationController.replaceLinks
);

router.delete(
  '/links/:linkId',
  requirePermission(PERMISSIONS.DOC_SECTION_LINKS_EDIT),
  DocumentationController.deleteLink
);

// Section 4: Roles
router.put(
  '/roles',
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.replaceRoles
);

router.post(
  '/roles',
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.createRole
);

router.delete(
  '/roles/:roleId',
  requirePermission(PERMISSIONS.DOC_SECTION_ROLES_EDIT),
  DocumentationController.deleteRole
);

// Section 5: Features, flows, & screens
router.post(
  '/features',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.createFeature
);

router.put(
  '/features/:featureId',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.updateFeature
);

router.delete(
  '/features/:featureId',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.deleteFeature
);

// Feature flows
router.post(
  '/features/:featureId/flows',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  uploadImage('version-flow').single('image'),
  DocumentationController.addFeatureFlow
);

router.delete(
  '/features/:featureId/flows/:flowId',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.deleteFeatureFlow
);

// Feature screens
router.post(
  '/features/:featureId/screens',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  uploadImage('version-screen').single('image'),
  DocumentationController.addFeatureScreen
);

router.delete(
  '/features/:featureId/screens/:screenId',
  requirePermission(PERMISSIONS.DOC_SECTION_FEATURES_EDIT),
  DocumentationController.deleteFeatureScreen
);

// Section 6: Architecture layers
router.post(
  '/architecture',
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.createArchitectureLayer
);

router.put(
  '/architecture',
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.replaceArchitecture
);

router.delete(
  '/architecture/:layerId',
  requirePermission(PERMISSIONS.DOC_SECTION_ARCH_EDIT),
  DocumentationController.deleteArchitectureLayer
);

// Section 7: Technology stack
router.post(
  '/tech-stacks',
  requirePermission(PERMISSIONS.DOC_SECTION_TECH_EDIT),
  DocumentationController.createTechStack
);

router.put(
  '/tech-stacks',
  requirePermission(PERMISSIONS.DOC_SECTION_TECH_EDIT),
  DocumentationController.replaceTechStack
);

router.delete(
  '/tech-stacks/:techId',
  requirePermission(PERMISSIONS.DOC_SECTION_TECH_EDIT),
  DocumentationController.deleteTechStack
);

// Section 8: Development history
router.post(
  '/history',
  requirePermission(PERMISSIONS.DOC_SECTION_HISTORY_EDIT),
  DocumentationController.createHistory
);

router.put(
  '/history',
  requirePermission(PERMISSIONS.DOC_SECTION_HISTORY_EDIT),
  DocumentationController.replaceHistory
);

router.delete(
  '/history/:historyId',
  requirePermission(PERMISSIONS.DOC_SECTION_HISTORY_EDIT),
  DocumentationController.deleteHistory
);

// Section 9: Team developers
router.post(
  '/team',
  requirePermission(PERMISSIONS.DOC_SECTION_TEAM_EDIT),
  DocumentationController.createTeamMember
);

router.put(
  '/team',
  requirePermission(PERMISSIONS.DOC_SECTION_TEAM_EDIT),
  DocumentationController.replaceTeam
);

router.delete(
  '/team/:memberId',
  requirePermission(PERMISSIONS.DOC_SECTION_TEAM_EDIT),
  DocumentationController.deleteTeamMember
);

// Section 10: Documents
router.get(
  '/documents',
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.listDocuments
);

router.post(
  '/documents',
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_UPLOAD),
  uploadDocument.single('file'),
  DocumentationController.uploadDocument
);

router.get(
  '/documents/:docId/download',
  requirePermission(PERMISSIONS.VERSION_VIEW),
  DocumentationController.downloadDocument
);

router.delete(
  '/documents/:docId',
  requirePermission(PERMISSIONS.DOC_SECTION_FILES_DELETE),
  DocumentationController.deleteDocument
);

export default router;
