import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { SYSTEM_ROLES } from '@/constants/status';
import { AppError } from '@/utils/app-error';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { deleteFileSafe } from '@/utils/file-hash';
import { ProjectMapper } from '@/mappers';
import { RbacHelper } from '@/helpers/rbac.helper';
import { NotificationHelper } from '@/helpers/notification.helper';
import {
  CreateProjectInput,
  UpdateProjectInput,
  AssignProjectUsersInput
} from '@/validations/project.validation';

export class ProjectService {
  static async listProjects(user: UserSession, pagination: PaginationParams, filterFunctionId?: string) {
    const where: any = ResourceScopeHelper.buildProjectScopeWhere(user);
    if (filterFunctionId) {
      where.function_id = filterFunctionId;
    }

    if (pagination.search) {
      where.AND = [
        {
          OR: [
            { project_name: { contains: pagination.search } },
            { description: { contains: pagination.search } }
          ]
        }
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.projects.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          function: { select: { id: true, name: true } },
          team_leader: { select: { id: true, name: true, email: true } },
          manager: { select: { id: true, name: true, email: true } },
          vp: { select: { id: true, name: true, email: true } },
          _count: { select: { applications: true, members: true } }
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
        team_leader: { select: { id: true, name: true, email: true, job_title: true } },
        manager: { select: { id: true, name: true, email: true, job_title: true } },
        vp: { select: { id: true, name: true, email: true, job_title: true } },
        _count: { select: { applications: true, members: true } },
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

    if (!item) {
      throw AppError.notFound('PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');
    }

    const hasFullScope = RbacHelper.hasFullProjectScope(item, user);
    const visibleApplications = hasFullScope
      ? item.applications
      : item.applications.filter(
          (app) => app.pic_id === user?.userId || app.members.some((m) => m.user_id === user?.userId)
        );

    return {
      ...ProjectMapper.toProjectDto(item),
      members: item.members.map((m) => ({
        user_id: m.user.id,
        name: m.user.name,
        email: m.user.email,
        job_title: m.user.job_title,
        role_code: m.user.role.role_code,
        role_name: m.user.role.role_name,
        assigned_at: m.assigned_at
      })),
      applications: visibleApplications.map(({ members, pic_id, ...appData }) => appData)
    };
  }

  static async createProject(input: CreateProjectInput, user: UserSession) {
    const functionExists = await prisma.functions.findUnique({
      where: { id: input.function_id }
    });
    if (!functionExists) {
      throw AppError.notFound('FUNCTION_NOT_FOUND', 'Divisi yang dipilih tidak ditemukan.');
    }

    if (user.roleCode === SYSTEM_ROLES.MANAGER && input.function_id !== user.functionId) {
      throw AppError.forbidden(
        'FORBIDDEN_RESOURCE',
        'Manager hanya dapat membuat proyek di bawah divisi yang dikelolanya.'
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const project = await tx.projects.create({
        data: {
          project_name: input.project_name,
          function_id: input.function_id,
          team_leader_id: input.team_leader_id ?? null,
          manager_id: input.manager_id ?? null,
          vp_id: input.vp_id ?? null,
          description: input.description ?? null
        },
        include: {
          function: { select: { id: true, name: true } },
          team_leader: { select: { id: true, name: true, email: true } },
          manager: { select: { id: true, name: true, email: true } },
          vp: { select: { id: true, name: true, email: true } },
          _count: { select: { applications: true, members: true } }
        }
      });

      if (input.team_leader_id) {
        await tx.user_projects.create({
          data: {
            project_id: project.id,
            user_id: input.team_leader_id
          }
        });
      }

      return project;
    });

    if (input.team_leader_id) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.team_leader_id],
        resourceType: 'PROJECT',
        resourceId: created.id,
        resourceName: created.project_name,
        roleContext: 'Team Leader Proyek',
        actor: user
      });
    }
    if (input.manager_id) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.manager_id],
        resourceType: 'PROJECT',
        resourceId: created.id,
        resourceName: created.project_name,
        roleContext: 'Manager Proyek',
        actor: user
      });
    }
    if (input.vp_id) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.vp_id],
        resourceType: 'PROJECT',
        resourceId: created.id,
        resourceName: created.project_name,
        roleContext: 'VP Proyek',
        actor: user
      });
    }

    return ProjectMapper.toProjectDto(created);
  }

  static async updateProject(projectId: string, input: UpdateProjectInput, user?: UserSession) {
    const existing = await prisma.projects.findUnique({ where: { id: projectId } });
    if (!existing) {
      throw AppError.notFound('PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const project = await tx.projects.update({
        where: { id: projectId },
        data: {
          ...(input.project_name !== undefined ? { project_name: input.project_name } : {}),
          ...(input.function_id !== undefined ? { function_id: input.function_id } : {}),
          ...(input.team_leader_id !== undefined ? { team_leader_id: input.team_leader_id } : {}),
          ...(input.manager_id !== undefined ? { manager_id: input.manager_id } : {}),
          ...(input.vp_id !== undefined ? { vp_id: input.vp_id } : {}),
          ...(input.description !== undefined ? { description: input.description } : {})
        },
        include: {
          function: { select: { id: true, name: true } },
          team_leader: { select: { id: true, name: true, email: true } },
          manager: { select: { id: true, name: true, email: true } },
          vp: { select: { id: true, name: true, email: true } },
          _count: { select: { applications: true, members: true } }
        }
      });

      if (input.team_leader_id && input.team_leader_id !== existing.team_leader_id) {
        await tx.user_projects.upsert({
          where: {
            user_id_project_id: {
              user_id: input.team_leader_id,
              project_id: projectId
            }
          },
          create: {
            user_id: input.team_leader_id,
            project_id: projectId
          },
          update: {}
        });
      }

      return project;
    });

    if (input.team_leader_id && input.team_leader_id !== existing.team_leader_id) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.team_leader_id],
        resourceType: 'PROJECT',
        resourceId: updated.id,
        resourceName: updated.project_name,
        roleContext: 'Team Leader Proyek',
        actor: user
      });
      if (existing.team_leader_id) {
        await NotificationHelper.notifyResourceUnassigned({
          targetUserIds: [existing.team_leader_id],
          resourceType: 'PROJECT',
          resourceId: updated.id,
          resourceName: updated.project_name,
          roleContext: 'Team Leader Proyek',
          replacedByName: updated.team_leader?.name,
          actor: user
        });
      }
    }
    if (input.manager_id && input.manager_id !== existing.manager_id) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.manager_id],
        resourceType: 'PROJECT',
        resourceId: updated.id,
        resourceName: updated.project_name,
        roleContext: 'Manager Proyek',
        actor: user
      });
      if (existing.manager_id) {
        await NotificationHelper.notifyResourceUnassigned({
          targetUserIds: [existing.manager_id],
          resourceType: 'PROJECT',
          resourceId: updated.id,
          resourceName: updated.project_name,
          roleContext: 'Manager Proyek',
          replacedByName: updated.manager?.name,
          actor: user
        });
      }
    }
    if (input.vp_id && input.vp_id !== existing.vp_id) {
      await NotificationHelper.notifyResourceAssignment({
        targetUserIds: [input.vp_id],
        resourceType: 'PROJECT',
        resourceId: updated.id,
        resourceName: updated.project_name,
        roleContext: 'VP Proyek',
        actor: user
      });
      if (existing.vp_id) {
        await NotificationHelper.notifyResourceUnassigned({
          targetUserIds: [existing.vp_id],
          resourceType: 'PROJECT',
          resourceId: updated.id,
          resourceName: updated.project_name,
          roleContext: 'VP Proyek',
          replacedByName: updated.vp?.name,
          actor: user
        });
      }
    }

    return ProjectMapper.toProjectDto(updated);
  }

  static async deleteProject(projectId: string) {
    const existing = await prisma.projects.findUnique({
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

    await prisma.projects.delete({ where: { id: projectId } });
    return null;
  }

  static async assignUsers(projectId: string, input: AssignProjectUsersInput) {
    const existing = await prisma.projects.findUnique({ where: { id: projectId } });
    if (!existing) {
      throw AppError.notFound('PROJECT_NOT_FOUND', 'Proyek tidak ditemukan.');
    }

    const assignments = input.user_ids.map((userId) => ({
      project_id: projectId,
      user_id: userId
    }));

    await prisma.user_projects.createMany({
      data: assignments,
      skipDuplicates: true
    });

    await NotificationHelper.notifyResourceAssignment({
      targetUserIds: input.user_ids,
      resourceType: 'PROJECT',
      resourceId: projectId,
      resourceName: existing.project_name,
      roleContext: 'Anggota Tim Proyek'
    });

    const totalMembers = await prisma.user_projects.count({
      where: { project_id: projectId }
    });

    return {
      project_id: projectId,
      total_members: totalMembers
    };
  }

  static async removeUser(projectId: string, userId: string, user?: UserSession) {
    const assignment = await prisma.user_projects.findUnique({
      where: {
        user_id_project_id: { user_id: userId, project_id: projectId }
      },
      include: {
        project: { select: { id: true, project_name: true } }
      }
    });

    if (!assignment) {
      throw AppError.notFound('MEMBER_NOT_FOUND', 'Pengguna tidak terdaftar dalam proyek ini.');
    }

    await prisma.user_projects.delete({
      where: {
        user_id_project_id: { user_id: userId, project_id: projectId }
      }
    });

    await NotificationHelper.notifyResourceUnassigned({
      targetUserIds: [userId],
      resourceType: 'PROJECT',
      resourceId: projectId,
      resourceName: assignment.project.project_name,
      roleContext: 'Anggota Tim Proyek',
      actor: user
    });

    return null;
  }

  static async updateBannerImage(projectId: string, filename: string) {
    const existing = await prisma.projects.findUnique({
      where: { id: projectId },
      select: { image_url: true }
    });

    const relativeUrl = `/storage/public/projects/${projectId}/images/${filename}`;

    const updated = await prisma.projects.update({
      where: { id: projectId },
      data: { image_url: relativeUrl },
      include: {
        function: { select: { id: true, name: true } },
        team_leader: { select: { id: true, name: true, email: true } },
        manager: { select: { id: true, name: true, email: true } },
        vp: { select: { id: true, name: true, email: true } },
        _count: { select: { applications: true, members: true } }
      }
    });

    if (existing?.image_url && existing.image_url !== relativeUrl) {
      deleteFileSafe(existing.image_url);
    }

    return ProjectMapper.toProjectDto(updated);
  }
}

export default ProjectService;
