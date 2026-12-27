import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';
import { AppError, assertFound } from '@/utils/app-error';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { deleteFileSafe, deleteDirectorySafe } from '@/utils/file-hash';
import { ProjectMapper } from '@/mappers';
import { RbacHelper } from '@/helpers/rbac.helper';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  CreateProjectInput,
  UpdateProjectInput
} from '@/validations/project.validation';

export class ProjectService {
  /**
   * Ensures PIC Project, Manager, and Vice President on a project are distinct,
   * existing, and ACTIVE users to preserve multi-tier approval integrity.
   */
  private static async validateLeadershipAssignments(
    picProjectId?: string | null,
    managerId?: string | null,
    vpId?: string | null
  ): Promise<void> {
    const assignments: Array<{ label: string; userId: string }> = [];
    if (picProjectId) assignments.push({ label: 'PIC Project', userId: picProjectId });
    if (managerId) assignments.push({ label: 'Manager', userId: managerId });
    if (vpId) assignments.push({ label: 'Vice President', userId: vpId });

    if (assignments.length === 0) return;

    const seen = new Map<string, string>();
    for (const item of assignments) {
      const existingRole = seen.get(item.userId);
      if (existingRole) {
        throw AppError.badRequest(
          'DUPLICATE_PROJECT_LEADERSHIP',
          `${existingRole} dan ${item.label} tidak boleh diisi oleh pengguna yang sama.`
        );
      }
      seen.set(item.userId, item.label);
    }

    const uniqueIds = Array.from(seen.keys());
    const users = await prisma.users.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, name: true, status: true }
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    for (const item of assignments) {
      const found = userMap.get(item.userId);
      if (!found) {
        throw AppError.notFound('USER_NOT_FOUND', `${item.label} yang dipilih tidak ditemukan.`);
      }
      if (found.status !== 'ACTIVE') {
        throw AppError.badRequest(
          'USER_INACTIVE',
          `${item.label} (${found.name}) berstatus tidak aktif dan tidak dapat ditugaskan.`
        );
      }
    }
  }

  static async listProjects(user: UserSession, pagination: PaginationParams, filterFunctionId?: string) {
    const scopeWhere = ResourceScopeHelper.buildProjectScopeWhere(user);
    const andConditions: Prisma.projectsWhereInput[] = [
      ...(Object.keys(scopeWhere).length > 0 ? [scopeWhere as Prisma.projectsWhereInput] : []),
      ...(filterFunctionId ? [{ function_id: filterFunctionId }] : []),
      ...(pagination.search
        ? [
            {
              OR: [
                { project_name: { contains: pagination.search } },
                { description: { contains: pagination.search } }
              ]
            }
          ]
        : [])
    ];

    const where: Prisma.projectsWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};

    const [rows, total] = await Promise.all([
      prisma.projects.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          function: { select: { id: true, name: true } },
          pic_project: { select: { id: true, name: true, email: true } },
          manager: { select: { id: true, name: true, email: true } },
          vp: { select: { id: true, name: true, email: true } },
          _count: { select: { applications: true } }
        }
      }),
      prisma.projects.count({ where })
    ]);

    return {
      items: rows.map((row) => ProjectMapper.toProjectDto(row)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  static async getProjectById(projectId: string, user?: UserSession) {
    const item = await prisma.projects.findUnique({
      where: { id: projectId },
      include: {
        function: { select: { id: true, name: true } },
        pic_project: { select: { id: true, name: true, email: true, job_title: true } },
        manager: { select: { id: true, name: true, email: true, job_title: true } },
        vp: { select: { id: true, name: true, email: true, job_title: true } },
        _count: { select: { applications: true } },
        applications: {
          select: {
            id: true,
            application_name: true,
            application_type: true,
            development_status: true,
            pic_id: true,
            image_url: true,
            created_at: true,
            members: { select: { user_id: true } }
          }
        }
      }
    });

    assertFound(item, 'PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');

    const hasFullScope = RbacHelper.hasFullProjectScope(item, user);
    const visibleApplications = hasFullScope
      ? item.applications
      : item.applications.filter(
          (app) => app.pic_id === user?.userId || app.members.some((m) => m.user_id === user?.userId)
        );

    return {
      ...ProjectMapper.toProjectDto(item),
      applications: visibleApplications.map(({ members, pic_id, ...appData }) => appData)
    };
  }

  static async createProject(
    input: CreateProjectInput,
    user: UserSession,
    preGeneratedProjectId?: string,
    imageFilename?: string
  ) {
    const functionExists = await prisma.functions.findUnique({
      where: { id: input.function_id }
    });
    assertFound(functionExists, 'FUNCTION_NOT_FOUND', 'Divisi yang dipilih tidak ditemukan.');

    if (
      user.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
      user.roleCode !== SYSTEM_ROLES.VP &&
      input.function_id !== user.functionId
    ) {
      throw AppError.forbidden(
        'FORBIDDEN_RESOURCE',
        'Anda hanya dapat membuat proyek di bawah divisi Anda sendiri.'
      );
    }

    await this.validateLeadershipAssignments(input.pic_project_id, input.manager_id, input.vp_id);

    const projectId = preGeneratedProjectId || crypto.randomUUID();
    const imageUrl = imageFilename
      ? `/storage/public/projects/${projectId}/images/${imageFilename}`
      : null;

    const created = await prisma.projects.create({
      data: {
        id: projectId,
        project_name: input.project_name,
        function_id: input.function_id,
        pic_project_id: input.pic_project_id ?? null,
        manager_id: input.manager_id ?? null,
        vp_id: input.vp_id ?? null,
        description: input.description ?? null,
        image_url: imageUrl
      },
      include: {
        function: { select: { id: true, name: true } },
        pic_project: { select: { id: true, name: true, email: true } },
        manager: { select: { id: true, name: true, email: true } },
        vp: { select: { id: true, name: true, email: true } },
        _count: { select: { applications: true } }
      }
    });

    const initialLeaders = [
      { userId: input.pic_project_id, roleContext: 'PIC Project' },
      { userId: input.manager_id, roleContext: 'Manager Proyek' },
      { userId: input.vp_id, roleContext: 'VP Proyek' }
    ];
    for (const leader of initialLeaders) {
      if (!leader.userId) continue;
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [leader.userId],
        resourceType: 'PROJECT',
        resourceId: created.id,
        resourceName: created.project_name,
        roleContext: leader.roleContext,
        actor: user
      });
    }

    return ProjectMapper.toProjectDto(created);
  }

  static async updateProject(
    projectId: string,
    input: UpdateProjectInput,
    user?: UserSession,
    imageFilename?: string
  ) {
    const existing = await prisma.projects.findUnique({ where: { id: projectId } });
    assertFound(existing, 'PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');

    if (
      user &&
      user.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
      user.roleCode !== SYSTEM_ROLES.VP &&
      input.function_id !== undefined &&
      input.function_id !== user.functionId
    ) {
      throw AppError.forbidden(
        'FORBIDDEN_RESOURCE',
        'Anda tidak dapat memindahkan proyek ke divisi lain.'
      );
    }

    const effectivePicProjectId =
      input.pic_project_id !== undefined ? input.pic_project_id : existing.pic_project_id;
    const effectiveManagerId =
      input.manager_id !== undefined ? input.manager_id : existing.manager_id;
    const effectiveVpId = input.vp_id !== undefined ? input.vp_id : existing.vp_id;

    await this.validateLeadershipAssignments(effectivePicProjectId, effectiveManagerId, effectiveVpId);

    const newImageUrl = imageFilename
      ? `/storage/public/projects/${projectId}/images/${imageFilename}`
      : undefined;

    const updated = await prisma.projects.update({
      where: { id: projectId },
      data: {
        ...(input.project_name !== undefined ? { project_name: input.project_name } : {}),
        ...(input.function_id !== undefined ? { function_id: input.function_id } : {}),
        ...(input.pic_project_id !== undefined ? { pic_project_id: input.pic_project_id } : {}),
        ...(input.manager_id !== undefined ? { manager_id: input.manager_id } : {}),
        ...(input.vp_id !== undefined ? { vp_id: input.vp_id } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(newImageUrl !== undefined ? { image_url: newImageUrl } : {})
      },
      include: {
        function: { select: { id: true, name: true } },
        pic_project: { select: { id: true, name: true, email: true } },
        manager: { select: { id: true, name: true, email: true } },
        vp: { select: { id: true, name: true, email: true } },
        _count: { select: { applications: true } }
      }
    });

    if (newImageUrl && existing.image_url && existing.image_url !== newImageUrl) {
      deleteFileSafe(existing.image_url);
    }

    const leadershipChanges = [
      {
        newId: input.pic_project_id,
        oldId: existing.pic_project_id,
        roleContext: 'PIC Project',
        replacedByName: updated.pic_project?.name
      },
      {
        newId: input.manager_id,
        oldId: existing.manager_id,
        roleContext: 'Manager Proyek',
        replacedByName: updated.manager?.name
      },
      {
        newId: input.vp_id,
        oldId: existing.vp_id,
        roleContext: 'VP Proyek',
        replacedByName: updated.vp?.name
      }
    ];

    for (const change of leadershipChanges) {
      if (change.newId === undefined || change.newId === change.oldId) continue;
      if (change.newId) {
        await NotificationHelper.notifyResourceAssignment({
          targetUserIds: [change.newId],
          resourceType: 'PROJECT',
          resourceId: updated.id,
          resourceName: updated.project_name,
          roleContext: change.roleContext,
          actor: user
        });
      }
      if (change.oldId) {
        await NotificationHelper.notifyResourceUnassigned({
          targetUserIds: [change.oldId],
          resourceType: 'PROJECT',
          resourceId: updated.id,
          resourceName: updated.project_name,
          roleContext: change.roleContext,
          replacedByName: change.replacedByName,
          actor: user
        });
      }
    }

    return ProjectMapper.toProjectDto(updated);
  }

  static async deleteProject(projectId: string) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId} FOR UPDATE`;
      const existing = await tx.projects.findUnique({
        where: { id: projectId },
        include: { _count: { select: { applications: true } } }
      });

      if (!existing) {
        throw AppError.notFound('PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');
      }

      if (existing._count.applications > 0) {
        throw AppError.badRequest(
          'PROJECT_HAS_APPLICATIONS',
          `Proyek '${existing.project_name}' tidak dapat dihapus karena masih memiliki ${existing._count.applications} aplikasi terkait. Hapus atau pindahkan aplikasi terlebih dahulu.`
        );
      }

      await tx.projects.delete({ where: { id: projectId } });
    });

    deleteDirectorySafe(`storage/public/projects/${projectId}`);
    return null;
  }
}

export default ProjectService;
