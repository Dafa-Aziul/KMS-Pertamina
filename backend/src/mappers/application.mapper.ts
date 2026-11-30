import { UserSession } from '@/middlewares/auth.middleware';
import { RbacHelper, UserApplicationAccessDto } from '@/helpers/rbac.helper';

export interface ApplicationItemDto {
  id: string;
  project_id: string;
  project_name: string;
  division: string;
  application_name: string;
  application_type: string;
  pic: { id: string; name: string; email: string } | null;
  approval_tier_target: string;
  development_status: string;
  description: string | null;
  image_url: string | null;
  active_version: {
    id: string;
    version_number: string;
    status: string;
    created_at: Date;
  } | null;
  user_access?: UserApplicationAccessDto;
  members_count: number;
  versions_count: number;
  created_at: Date;
  updated_at: Date;
}

export interface VersionItemDto {
  id: string;
  application_id: string;
  version_number: string;
  status: string;
  is_active: boolean;
  change_note: string | null;
  created_by: {
    id: string;
    name: string;
    email: string;
  } | null;
  created_at: Date;
  updated_at: Date;
}

export interface DocumentItemDto {
  id: string;
  application_version_id: string;
  document_name: string;
  category: string;
  version_number: string;
  summary: string | null;
  total_pages: number | null;
  file_name: string;
  file_path: string;
  file_hash: string;
  file_extension: string;
  file_size: number;
  last_updated: Date;
}

export interface RoleUseCaseAttachmentDto {
  id: string;
  application_version_id: string;
  title: string;
  file_name: string;
  file_url: string;
  mime_type: string;
  file_size: number;
  file_hash: string;
  created_at: Date;
}

export interface ArchitectureDiagramDto {
  id: string;
  application_version_id: string;
  diagram_type: string;
  title: string;
  file_name: string;
  file_url: string;
  mime_type: string;
  file_size: number;
  file_hash: string;
  created_at: Date;
}

export class ApplicationMapper {
  static toApplicationDto(item: any, user?: UserSession): ApplicationItemDto {
    const activeVer = item.versions?.find((v: any) => v.is_active) ?? null;

    return {
      id: item.id,
      project_id: item.project_id,
      project_name: item.project?.project_name ?? '',
      division: item.project?.function?.name ?? '',
      application_name: item.application_name,
      application_type: item.application_type,
      pic: item.pic ? { id: item.pic.id, name: item.pic.name, email: item.pic.email } : null,
      approval_tier_target: item.approval_tier_target,
      development_status: item.development_status,
      description: item.description ?? null,
      image_url: item.image_url ?? null,
      active_version: activeVer
        ? {
            id: activeVer.id,
            version_number: activeVer.version_number,
            status: activeVer.status,
            created_at: activeVer.created_at
          }
        : null,
      ...(user ? { user_access: RbacHelper.buildUserApplicationAccess(item, user) } : {}),
      members_count: item._count?.members ?? 0,
      versions_count: item._count?.versions ?? 0,
      created_at: item.created_at,
      updated_at: item.updated_at
    };
  }

  static toVersionDto(item: any): VersionItemDto {
    return {
      id: item.id,
      application_id: item.application_id,
      version_number: item.version_number,
      status: item.status,
      is_active: item.is_active,
      change_note: item.change_note ?? null,
      created_by: item.author
        ? {
            id: item.author.id,
            name: item.author.name,
            email: item.author.email
          }
        : null,
      created_at: item.created_at,
      updated_at: item.updated_at
    };
  }

  static toFeatureDto(feat: any) {
    return {
      id: feat.id,
      application_version_id: feat.application_version_id,
      feature_name: feat.feature_name,
      description: feat.description,
      build_date: feat.build_date,
      last_updated: feat.last_updated,
      roles: (feat.role_accesses || []).map((ra: any) => ({
        id: ra.role?.id ?? ra.role_id,
        role_name: ra.role?.role_name ?? ''
      })),
      flows: feat.flows || [],
      screens: feat.screens || []
    };
  }

  static toDocumentDto(doc: any): DocumentItemDto {
    return {
      id: doc.id,
      application_version_id: doc.application_version_id,
      document_name: doc.document_name,
      category: doc.category,
      version_number: doc.version_number,
      summary: doc.summary ?? null,
      total_pages: doc.total_pages ?? null,
      file_name: doc.file_name,
      file_path: doc.file_path,
      file_hash: doc.file_hash,
      file_extension: doc.file_extension,
      file_size: Number(doc.file_size),
      last_updated: doc.last_updated
    };
  }

  static toRoleAttachmentDto(att: any): RoleUseCaseAttachmentDto {
    return {
      id: att.id,
      application_version_id: att.application_version_id,
      title: att.title,
      file_name: att.file_name,
      file_url: att.file_url,
      mime_type: att.mime_type,
      file_size: Number(att.file_size),
      file_hash: att.file_hash,
      created_at: att.created_at
    };
  }

  static toArchitectureDiagramDto(diag: any): ArchitectureDiagramDto {
    return {
      id: diag.id,
      application_version_id: diag.application_version_id,
      diagram_type: diag.diagram_type || 'SYSTEM_ARCHITECTURE',
      title: diag.title,
      file_name: diag.file_name,
      file_url: diag.file_url,
      mime_type: diag.mime_type,
      file_size: Number(diag.file_size),
      file_hash: diag.file_hash,
      created_at: diag.created_at
    };
  }
}

export default ApplicationMapper;
