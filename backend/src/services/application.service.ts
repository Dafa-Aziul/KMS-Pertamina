import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES, VERSION_STATUS } from '@/constants/status';
import { AppError, assertFound } from '@/utils/app-error';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { deleteFileSafe, deleteDirectorySafe } from '@/utils/file-hash';
import { VectorStore } from '@/utils/vector-store';
import { AiQueryCache } from '@/utils/ai-cache';
import { ApplicationMapper } from '@/mappers';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  CreateApplicationInput,
  UpdateApplicationInput,
  AssignApplicationUsersInput
} from '@/validations/application.validation';

export class ApplicationService {
  /**
   * Ensures all target user IDs exist and are ACTIVE before assigning them as PIC or team members.
   */
  private static async validateActiveUsers(userIds: string[], roleLabel: string): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const users = await prisma.users.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, name: true, status: true }
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    for (const id of uniqueIds) {
      const found = userMap.get(id);
      if (!found) {
        throw AppError.notFound('USER_NOT_FOUND', `${roleLabel} yang dipilih tidak ditemukan.`);
      }
      if (found.status !== 'ACTIVE') {
        throw AppError.badRequest(
          'USER_INACTIVE',
          `${roleLabel} (${found.name}) berstatus tidak aktif dan tidak dapat ditugaskan.`
        );
      }
    }
  }

  static async listApplications(
    user: UserSession,
    pagination: PaginationParams,
    filters?: { projectId?: string; applicationType?: string; developmentStatus?: string }
  ) {
    const scopeWhere = ResourceScopeHelper.buildApplicationScopeWhere(user);
    const andConditions: Prisma.applicationsWhereInput[] = [
      ...(Object.keys(scopeWhere).length > 0 ? [scopeWhere as Prisma.applicationsWhereInput] : []),
      ...(filters?.projectId ? [{ project_id: filters.projectId }] : []),
      ...(filters?.applicationType ? [{ application_type: filters.applicationType }] : []),
      ...(filters?.developmentStatus ? [{ development_status: filters.developmentStatus }] : []),
      ...(pagination.search
        ? [
            {
              OR: [
                { application_name: { contains: pagination.search } },
                { description: { contains: pagination.search } }
              ]
            }
          ]
        : [])
    ];

    const where: Prisma.applicationsWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};

    const [rows, total] = await Promise.all([
      prisma.applications.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          project: {
            select: {
              id: true,
              project_name: true,
              function_id: true,
              pic_project_id: true,
              manager_id: true,
              vp_id: true,
              function: { select: { id: true, name: true } }
            }
          },
          pic: { select: { id: true, name: true, email: true } },
          members: {
            where: { user_id: user.userId },
            select: { user_id: true }
          },
          versions: {
            where: { is_active: true },
            select: { id: true, version_number: true, status: true, created_at: true }
          },
          _count: { select: { members: true, versions: true } }
        }
      }),
      prisma.applications.count({ where })
    ]);

    return {
      items: rows.map((row) => ApplicationMapper.toApplicationDto(row, user)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  static async getApplicationById(appId: string, user?: UserSession) {
    const item = await prisma.applications.findUnique({
      where: { id: appId },
      include: {
        project: {
          select: {
            id: true,
            project_name: true,
            function_id: true,
            pic_project_id: true,
            manager_id: true,
            vp_id: true,
            function: { select: { id: true, name: true } },
            pic_project: { select: { id: true, name: true, email: true } },
            manager: { select: { id: true, name: true, email: true } },
            vp: { select: { id: true, name: true, email: true } }
          }
        },
        pic: { select: { id: true, name: true, email: true, job_title: true } },
        versions: {
          orderBy: { created_at: 'desc' },
          select: {
            id: true,
            version_number: true,
            status: true,
            is_active: true,
            change_note: true,
            created_at: true,
            author: { select: { id: true, name: true } }
          }
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                job_title: true,
                role: { select: { role_code: true, role_name: true } }
              }
            }
          }
        },
        _count: { select: { members: true, versions: true } }
      }
    });

    assertFound(item, 'APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');

    return {
      ...ApplicationMapper.toApplicationDto(item, user),
      project: item.project,
      members: item.members.map((m) => ({
        user_id: m.user.id,
        name: m.user.name,
        email: m.user.email,
        job_title: m.user.job_title,
        role_code: m.user.role.role_code,
        role_name: m.user.role.role_name,
        assigned_at: m.assigned_at
      })),
      all_versions: item.versions
    };
  }

  static async createApplication(
    input: CreateApplicationInput,
    user: UserSession,
    preGeneratedAppId?: string,
    iconFilename?: string
  ) {
    const project = await prisma.projects.findUnique({
      where: { id: input.project_id }
    });
    assertFound(project, 'PROJECT_NOT_FOUND', 'Proyek induk yang dipilih tidak ditemukan.');

    if (user.roleCode === SYSTEM_ROLES.MANAGER && project.function_id !== user.functionId) {
      throw AppError.forbidden('FORBIDDEN_RESOURCE', 'Manager hanya dapat membuat aplikasi pada proyek di divisinya.');
    }

    if (
      user.roleCode !== SYSTEM_ROLES.SUPER_ADMIN &&
      user.roleCode !== SYSTEM_ROLES.VP &&
      user.roleCode !== SYSTEM_ROLES.MANAGER
    ) {
      if (project.pic_project_id !== user.userId) {
        throw AppError.forbidden(
          'FORBIDDEN_RESOURCE',
          'Anda hanya dapat membuat aplikasi pada proyek yang ditugaskan kepada Anda sebagai PIC Project.'
        );
      }
    }

    await this.validateActiveUsers([input.pic_id], 'User PIC Utama');

    const appId = preGeneratedAppId || crypto.randomUUID();
    const imageUrl = iconFilename
      ? `/storage/public/applications/${appId}/icon/${iconFilename}`
      : null;

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM projects WHERE id = ${input.project_id} FOR UPDATE`;
      const lockedProject = await tx.projects.findUnique({
        where: { id: input.project_id },
        select: { id: true }
      });
      assertFound(lockedProject, 'PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');

      const app = await tx.applications.create({
        data: {
          id: appId,
          project_id: input.project_id,
          application_name: input.application_name,
          application_type: input.application_type,
          pic_id: input.pic_id,
          approval_tier_target: input.approval_tier_target,
          development_status: input.development_status,
          description: input.description ?? null,
          image_url: imageUrl
        }
      });

      await tx.user_applications.create({
        data: {
          application_id: app.id,
          user_id: input.pic_id
        }
      });

      await tx.application_versions.create({
        data: {
          application_id: app.id,
          version_number: '1.0.0',
          status: 'DRAFT',
          is_active: false,
          created_by: input.pic_id,
          change_note: 'Inisialisasi versi perdana dokumentasi sistem.'
        }
      });

      return await tx.applications.findUnique({
        where: { id: app.id },
        include: {
          project: {
            select: {
              id: true,
              project_name: true,
              function_id: true,
              pic_project_id: true,
              manager_id: true,
              vp_id: true,
              function: { select: { id: true, name: true } }
            }
          },
          pic: { select: { id: true, name: true, email: true } },
          members: { select: { user_id: true } },
          versions: true,
          _count: { select: { members: true, versions: true } }
        }
      });
    });

    if (result) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.pic_id],
        resourceType: 'APPLICATION',
        resourceId: result.id,
        resourceName: result.application_name,
        projectId: result.project_id,
        applicationId: result.id,
        roleContext: 'PIC Utama Aplikasi (Versi 1.0.0 DRAFT siap diisi dokumentasinya)',
        actor: user
      });
    }

    return ApplicationMapper.toApplicationDto(result, user);
  }

  static async updateApplication(
    appId: string,
    input: UpdateApplicationInput,
    user?: UserSession,
    iconFilename?: string
  ) {
    const existing = await prisma.applications.findUnique({ where: { id: appId } });
    assertFound(existing, 'APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');

    const newPicId = input.pic_id && input.pic_id !== existing.pic_id ? input.pic_id : null;
    if (newPicId) {
      await this.validateActiveUsers([newPicId], 'User PIC baru');
    }

    const newImageUrl = iconFilename
      ? `/storage/public/applications/${appId}/icon/${iconFilename}`
      : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      if (newPicId) {
        await tx.user_applications.createMany({
          data: [{ application_id: appId, user_id: newPicId }],
          skipDuplicates: true
        });
      }

      return await tx.applications.update({
        where: { id: appId },
        data: {
          ...(input.application_name !== undefined ? { application_name: input.application_name } : {}),
          ...(input.application_type !== undefined ? { application_type: input.application_type } : {}),
          ...(input.pic_id !== undefined ? { pic_id: input.pic_id } : {}),
          ...(input.approval_tier_target !== undefined ? { approval_tier_target: input.approval_tier_target } : {}),
          ...(input.development_status !== undefined ? { development_status: input.development_status } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(newImageUrl !== undefined ? { image_url: newImageUrl } : {})
        },
        include: {
          project: {
            select: {
              id: true,
              project_name: true,
              function_id: true,
              pic_project_id: true,
              manager_id: true,
              vp_id: true,
              function: { select: { id: true, name: true } }
            }
          },
          pic: { select: { id: true, name: true, email: true } },
          members: { select: { user_id: true } },
          versions: { where: { is_active: true } },
          _count: { select: { members: true, versions: true } }
        }
      });
    });

    if (newImageUrl && existing.image_url && existing.image_url !== newImageUrl) {
      deleteFileSafe(existing.image_url);
    }

    if (newPicId) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [newPicId],
        resourceType: 'APPLICATION',
        resourceId: updated.id,
        resourceName: updated.application_name,
        projectId: updated.project_id,
        applicationId: updated.id,
        roleContext: 'PIC Utama Aplikasi',
        actor: user
      });
      if (existing.pic_id) {
        await NotificationHelper.notifyResourceUnassigned({
          targetUserIds: [existing.pic_id],
          resourceType: 'APPLICATION',
          resourceId: updated.id,
          resourceName: updated.application_name,
          projectId: updated.project_id,
          applicationId: updated.id,
          roleContext: 'PIC Utama Aplikasi',
          replacedByName: updated.pic?.name,
          actor: user
        });
      }
    }

    if (
      input.development_status !== undefined &&
      input.development_status !== existing.development_status
    ) {
      await NotificationHelper.notifyApplicationStatusChanged(
        updated.id,
        existing.development_status,
        updated.development_status,
        user
      );
    }

    return ApplicationMapper.toApplicationDto(updated, user);
  }

  static async deleteApplication(appId: string) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM applications WHERE id = ${appId} FOR UPDATE`;
      const existing = await tx.applications.findUnique({
        where: { id: appId },
        include: { versions: { select: { id: true, status: true } } }
      });

      assertFound(existing, 'APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');

      const hasPublishedVersion = existing.versions.some((v) => v.status === VERSION_STATUS.PUBLISHED);
      if (hasPublishedVersion) {
        throw AppError.badRequest(
          'APPLICATION_HAS_PUBLISHED_VERSIONS',
          `Aplikasi '${existing.application_name}' tidak dapat dihapus karena sudah memiliki versi yang telah dipublikasikan.`
        );
      }

      await tx.applications.delete({ where: { id: appId } });
    });

    deleteDirectorySafe(`storage/public/applications/${appId}`);
    deleteDirectorySafe(`storage/private/applications/${appId}`);
    await VectorStore.deleteAppChunks(appId).catch(() => {});
    AiQueryCache.invalidateByAppId(appId);

    return null;
  }

  static async assignUsers(appId: string, input: AssignApplicationUsersInput) {
    const app = await prisma.applications.findUnique({ where: { id: appId } });
    assertFound(app, 'APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');

    await this.validateActiveUsers(input.user_ids, 'Anggota tim');

    const assignments = input.user_ids.map((userId) => ({
      application_id: appId,
      user_id: userId
    }));

    await prisma.user_applications.createMany({
      data: assignments,
      skipDuplicates: true
    });

    await NotificationHelper.notifyResourceAssignment({
      targetUserIds: input.user_ids,
      resourceType: 'APPLICATION',
      resourceId: appId,
      resourceName: app.application_name,
      projectId: app.project_id,
      applicationId: appId,
      roleContext: 'Anggota Tim Aplikasi'
    });

    const totalMembers = await prisma.user_applications.count({
      where: { application_id: appId }
    });

    return {
      application_id: appId,
      total_members: totalMembers
    };
  }

  static async removeUser(appId: string, userId: string, user?: UserSession) {
    const app = await prisma.applications.findUnique({ where: { id: appId } });
    assertFound(app, 'APPLICATION_NOT_FOUND', 'Aplikasi tidak ditemukan.');

    if (app.pic_id === userId) {
      throw AppError.badRequest(
        'CANNOT_REMOVE_PIC',
        'PIC Utama tidak dapat dihapus dari daftar anggota tim. Ubah PIC aplikasi terlebih dahulu jika ingin mencabut akses.'
      );
    }

    const assignment = await prisma.user_applications.findUnique({
      where: {
        user_id_application_id: { user_id: userId, application_id: appId }
      }
    });

    assertFound(assignment, 'MEMBER_NOT_FOUND', 'Pengguna tidak terdaftar sebagai anggota dalam aplikasi ini.');

    await prisma.user_applications.delete({
      where: {
        user_id_application_id: { user_id: userId, application_id: appId }
      }
    });

    await NotificationHelper.notifyResourceUnassigned({
      targetUserIds: [userId],
      resourceType: 'APPLICATION',
      resourceId: appId,
      resourceName: app.application_name,
      projectId: app.project_id,
      applicationId: appId,
      roleContext: 'Anggota Tim Aplikasi',
      actor: user
    });

    return null;
  }
}

export default ApplicationService;
