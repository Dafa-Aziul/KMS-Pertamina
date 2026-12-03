import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { PermissionCache } from '@/utils/permission-cache';
import { SYSTEM_ROLES, VERSION_STATUS } from '@/constants/status';
import { PERMISSIONS } from '@/constants/permissions';

export class SearchService {
  static async globalSearch(user: UserSession, rawQuery?: string, rawLimit?: string | number) {
    const keyword = (rawQuery || '').trim();
    const limit = Math.min(20, Math.max(1, Number(rawLimit) || 5));

    if (!keyword) {
      return {
        query: '',
        limit_per_category: limit,
        total_matches: 0,
        results: {
          applications: [],
          projects: [],
          features: [],
          documents: [],
          functions: [],
          roles: [],
          users: []
        }
      };
    }

    const appScope = ResourceScopeHelper.buildApplicationScopeWhere(user);
    const projectScope = ResourceScopeHelper.buildProjectScopeWhere(user);
    const isSuperAdmin = user.roleCode === SYSTEM_ROLES.SUPER_ADMIN;
    const canViewRoles = isSuperAdmin || PermissionCache.hasPermission(user.roleId, PERMISSIONS.ROLE_VIEW);
    const canViewUsers = isSuperAdmin || PermissionCache.hasPermission(user.roleId, PERMISSIONS.USER_VIEW);

    // Filter active version (or latest draft if unpublished) for features & documents
    const representativeVersionFilter = {
      application: appScope,
      OR: [
        { is_active: true },
        {
          status: { in: [VERSION_STATUS.DRAFT, VERSION_STATUS.IN_REVIEW] },
          application: {
            versions: { none: { is_active: true } }
          }
        }
      ]
    };

    const [applications, projects, features, documents, functions, roles, users] = await Promise.all([
      // Applications
      prisma.applications.findMany({
        where: {
          AND: [
            appScope,
            {
              OR: [
                { application_name: { contains: keyword } },
                { description: { contains: keyword } }
              ]
            }
          ]
        },
        take: limit,
        orderBy: { updated_at: 'desc' },
        select: {
          id: true,
          application_name: true,
          application_type: true,
          development_status: true,
          description: true,
          image_url: true,
          project: {
            select: {
              id: true,
              project_name: true,
              function: { select: { name: true } }
            }
          }
        }
      }),

      // Projects
      prisma.projects.findMany({
        where: {
          AND: [
            projectScope,
            {
              OR: [
                { project_name: { contains: keyword } },
                { description: { contains: keyword } }
              ]
            }
          ]
        },
        take: limit,
        orderBy: { updated_at: 'desc' },
        select: {
          id: true,
          project_name: true,
          description: true,
          image_url: true,
          function: { select: { id: true, name: true } }
        }
      }),

      // Features
      prisma.application_features.findMany({
        where: {
          version: representativeVersionFilter,
          OR: [
            { feature_name: { contains: keyword } },
            { description: { contains: keyword } }
          ]
        },
        take: limit,
        select: {
          id: true,
          feature_name: true,
          description: true,
          version: {
            select: {
              id: true,
              version_number: true,
              status: true,
              application: {
                select: { id: true, application_name: true }
              }
            }
          }
        }
      }),

      // Documents
      prisma.application_documents.findMany({
        where: {
          version: representativeVersionFilter,
          OR: [
            { document_name: { contains: keyword } },
            { file_name: { contains: keyword } },
            { category: { contains: keyword } },
            { summary: { contains: keyword } }
          ]
        },
        take: limit,
        orderBy: { last_updated: 'desc' },
        select: {
          id: true,
          document_name: true,
          category: true,
          file_name: true,
          file_extension: true,
          file_size: true,
          file_hash: true,
          version: {
            select: {
              id: true,
              version_number: true,
              application: {
                select: { id: true, application_name: true }
              }
            }
          }
        }
      }),

      // Functions / Divisi
      prisma.functions.findMany({
        where: {
          OR: [
            { name: { contains: keyword } },
            { description: { contains: keyword } }
          ]
        },
        take: limit,
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          description: true
        }
      }),

      // Roles (PBAC guarded)
      canViewRoles
        ? prisma.roles.findMany({
            where: {
              OR: [
                { role_name: { contains: keyword } },
                { role_code: { contains: keyword } },
                { description: { contains: keyword } }
              ]
            },
            take: limit,
            orderBy: { role_name: 'asc' },
            select: {
              id: true,
              role_code: true,
              role_name: true,
              description: true,
              is_system: true
            }
          })
        : Promise.resolve([]),

      // Users (PBAC guarded)
      canViewUsers
        ? prisma.users.findMany({
            where: {
              OR: [
                { name: { contains: keyword } },
                { email: { contains: keyword } },
                { job_title: { contains: keyword } }
              ]
            },
            take: limit,
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true,
              email: true,
              job_title: true,
              role: { select: { role_name: true } },
              function: { select: { name: true } }
            }
          })
        : Promise.resolve([])
    ]);

    const totalMatches =
      applications.length +
      projects.length +
      features.length +
      documents.length +
      functions.length +
      roles.length +
      users.length;

    return {
      query: keyword,
      limit_per_category: limit,
      total_matches: totalMatches,
      results: {
        applications: applications.map((a) => ({
          id: a.id,
          application_name: a.application_name,
          application_type: a.application_type,
          development_status: a.development_status,
          description: a.description,
          image_url: a.image_url,
          project_id: a.project.id,
          project_name: a.project.project_name,
          division: a.project.function.name
        })),
        projects: projects.map((p) => ({
          id: p.id,
          project_name: p.project_name,
          description: p.description,
          image_url: p.image_url,
          function_id: p.function.id,
          division: p.function.name
        })),
        features: features.map((f) => ({
          id: f.id,
          feature_name: f.feature_name,
          description: f.description,
          application_id: f.version.application.id,
          application_name: f.version.application.application_name,
          version_id: f.version.id,
          version_number: f.version.version_number
        })),
        documents: documents.map((d) => ({
          id: d.id,
          document_name: d.document_name,
          category: d.category,
          file_name: d.file_name,
          file_extension: d.file_extension,
          file_size: Number(d.file_size),
          file_hash: d.file_hash,
          application_id: d.version.application.id,
          application_name: d.version.application.application_name,
          version_id: d.version.id,
          version_number: d.version.version_number
        })),
        functions: functions.map((fn) => ({
          id: fn.id,
          name: fn.name,
          description: fn.description
        })),
        roles: roles.map((r) => ({
          id: r.id,
          role_code: r.role_code,
          role_name: r.role_name,
          description: r.description,
          is_system: r.is_system
        })),
        users: users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          job_title: u.job_title,
          role_name: u.role?.role_name || null,
          division: u.function?.name || null
        }))
      }
    };
  }
}

export default SearchService;
