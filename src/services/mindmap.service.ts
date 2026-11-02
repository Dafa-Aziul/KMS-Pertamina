import { prisma } from '@/config/database';
import { AppError } from '@/utils/app-error';

export class MindmapService {
  static async getVirtualMindmap(appId: string, versionId?: string) {
    const app = await prisma.applications.findUnique({
      where: { id: appId },
      select: {
        id: true,
        application_name: true,
        application_type: true,
        development_status: true,
        image_url: true,
        project: {
          select: {
            id: true,
            project_name: true,
            function: { select: { id: true, name: true } }
          }
        }
      }
    });

    if (!app) {
      throw AppError.notFound('APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');
    }

    // Resolve target version (specific ID, active version, or latest fallback)
    let version = null;
    if (versionId && versionId !== 'active') {
      version = await prisma.application_versions.findFirst({
        where: { id: versionId, application_id: appId },
        select: { id: true, version_number: true, status: true, is_active: true, created_at: true }
      });
    } else {
      version =
        (await prisma.application_versions.findFirst({
          where: { application_id: appId, is_active: true },
          select: { id: true, version_number: true, status: true, is_active: true, created_at: true }
        })) ??
        (await prisma.application_versions.findFirst({
          where: { application_id: appId },
          orderBy: { created_at: 'desc' },
          select: { id: true, version_number: true, status: true, is_active: true, created_at: true }
        }));
    }

    if (!version) {
      throw AppError.notFound('VERSION_NOT_FOUND', 'Versi aplikasi tidak ditemukan untuk pembuatan Virtual Mindmap.');
    }

    // Query all 4 mindmap branches in parallel
    const [roles, features, techStacks, documents] = await Promise.all([
      // Branch 1: Users
      prisma.application_roles.findMany({
        where: { application_version_id: version.id },
        orderBy: { created_at: 'asc' },
        select: {
          id: true,
          role_name: true,
          access_level: true,
          description: true
        }
      }),

      // Branch 2: Features
      prisma.application_features.findMany({
        where: { application_version_id: version.id },
        include: {
          role_accesses: {
            include: { role: { select: { id: true, role_name: true } } }
          },
          flows: {
            orderBy: { created_at: 'asc' },
            select: { id: true, flow_name: true, flow_type: true, preview_url: true, source_url: true }
          },
          screens: {
            orderBy: { created_at: 'asc' },
            select: { id: true, screen_name: true, image_url: true, description: true }
          }
        }
      }),

      // Branch 3: Technology stack
      prisma.application_technology_stack.findMany({
        where: { application_version_id: version.id },
        orderBy: [{ category: 'asc' }, { technology_name: 'asc' }],
        select: {
          id: true,
          category: true,
          technology_name: true,
          value: true
        }
      }),

      // Branch 4: Documents
      prisma.application_documents.findMany({
        where: { application_version_id: version.id },
        orderBy: { last_updated: 'desc' },
        select: {
          id: true,
          document_name: true,
          category: true,
          version_number: true,
          file_name: true,
          file_extension: true,
          file_size: true,
          file_hash: true
        }
      })
    ]);

    // Group technology stack by category
    const categories = Array.from(new Set(techStacks.map((t) => t.category)));
    const technologyGroups = categories.map((category) => ({
      category,
      items: techStacks
        .filter((t) => t.category === category)
        .map((t) => ({
          id: t.id,
          name: t.technology_name,
          value: t.value
        }))
    }));

    return {
      root: {
        application_id: app.id,
        application_name: app.application_name,
        application_type: app.application_type,
        development_status: app.development_status,
        image_url: app.image_url,
        project_id: app.project.id,
        project_name: app.project.project_name,
        division: app.project.function.name,
        version: {
          id: version.id,
          version_number: version.version_number,
          status: version.status,
          is_active: version.is_active
        }
      },
      branches: {
        users: roles.map((r) => ({
          id: r.id,
          name: r.role_name,
          access_level: r.access_level,
          description: r.description
        })),
        features: features.map((f) => ({
          id: f.id,
          name: f.feature_name,
          description: f.description,
          allowed_roles: f.role_accesses.map((ra) => ({
            id: ra.role.id,
            name: ra.role.role_name
          })),
          flows: f.flows,
          screens: f.screens
        })),
        technology: technologyGroups,
        documents: documents.map((d) => ({
          id: d.id,
          name: d.document_name,
          category: d.category,
          version_number: d.version_number,
          file_name: d.file_name,
          file_extension: d.file_extension,
          file_size: Number(d.file_size),
          file_hash: d.file_hash
        }))
      }
    };
  }
}

export default MindmapService;
