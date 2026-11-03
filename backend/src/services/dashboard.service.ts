import { prisma } from '@/config/database';
import { UserSession } from '@/middlewares/auth.middleware';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { ApprovalMapper } from '@/mappers';
import { ApprovalService } from '@/services/approval.service';

export class DashboardService {
  static async getExecutiveSummary(user: UserSession) {
    const projectScope = ResourceScopeHelper.buildProjectScopeWhere(user);
    const appScope = ResourceScopeHelper.buildApplicationScopeWhere(user);
    const hasAppScope = Object.keys(appScope).length > 0;

    const versionScopeWhere = hasAppScope ? { application: appScope } : {};
    const docScopeWhere = hasAppScope ? { version: { application: appScope } } : {};
    const logScopeWhere = hasAppScope ? { version: { application: appScope } } : {};

    const [
      totalFunctions,
      totalProjects,
      totalApplications,
      publishedApplications,
      totalDocuments,
      myPendingApprovalsCount,
      unreadNotificationsCount,
      appsByDevStatusRaw,
      appsByTierTargetRaw,
      appsByTypeRaw,
      versionsByStatusRaw,
      recentApplicationsRaw,
      recentApprovalsRaw
    ] = await Promise.all([
      prisma.functions.count(),
      prisma.projects.count({ where: projectScope }),
      prisma.applications.count({ where: appScope }),
      prisma.applications.count({
        where: {
          ...appScope,
          versions: { some: { is_active: true, status: 'PUBLISHED' } }
        }
      }),
      prisma.application_documents.count({ where: docScopeWhere }),
      ApprovalService.countMyPendingApprovals(user),
      prisma.notifications.count({ where: { user_id: user.userId, is_read: false, deleted_at: null } }),
      prisma.applications.groupBy({
        by: ['development_status'],
        where: appScope,
        _count: { id: true }
      }),
      prisma.applications.groupBy({
        by: ['approval_tier_target'],
        where: appScope,
        _count: { id: true }
      }),
      prisma.applications.groupBy({
        by: ['application_type'],
        where: appScope,
        _count: { id: true }
      }),
      prisma.application_versions.groupBy({
        by: ['status'],
        where: versionScopeWhere,
        _count: { id: true }
      }),
      prisma.applications.findMany({
        where: appScope,
        take: 5,
        orderBy: { updated_at: 'desc' },
        select: {
          id: true,
          application_name: true,
          image_url: true,
          application_type: true,
          development_status: true,
          approval_tier_target: true,
          updated_at: true,
          project: {
            select: {
              id: true,
              project_name: true,
              function: { select: { id: true, name: true } }
            }
          },
          pic: { select: { id: true, name: true, job_title: true } },
          versions: {
            orderBy: { created_at: 'desc' },
            take: 1,
            select: {
              id: true,
              version_number: true,
              status: true,
              is_active: true,
              updated_at: true
            }
          }
        }
      }),
      prisma.version_approval_logs.findMany({
        where: logScopeWhere,
        take: 5,
        orderBy: { action_at: 'desc' },
        select: {
          id: true,
          approval_code: true,
          tier_level: true,
          action: true,
          comments: true,
          action_at: true,
          approver: { select: { id: true, name: true, job_title: true } },
          version: {
            select: {
              id: true,
              version_number: true,
              application: {
                select: {
                  id: true,
                  application_name: true,
                  project: { select: { id: true, project_name: true } }
                }
              }
            }
          }
        }
      })
    ]);

    return {
      counts: {
        total_functions: totalFunctions,
        total_projects: totalProjects,
        total_applications: totalApplications,
        published_applications: publishedApplications,
        total_documents: totalDocuments,
        my_pending_approvals_count: myPendingApprovalsCount,
        unread_notifications_count: unreadNotificationsCount
      },
      distributions: {
        applications_by_development_status: ApprovalMapper.mapGroupByCount(
          appsByDevStatusRaw,
          'development_status',
          ['DEVELOPMENT', 'PRODUCTION', 'MAINTENANCE', 'DEPRECATED']
        ),
        applications_by_approval_tier_target: ApprovalMapper.mapGroupByCount(
          appsByTierTargetRaw,
          'approval_tier_target',
          ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP']
        ),
        applications_by_type: ApprovalMapper.mapGroupByCount(appsByTypeRaw, 'application_type'),
        versions_by_status: ApprovalMapper.mapGroupByCount(versionsByStatusRaw, 'status', [
          'DRAFT',
          'IN_REVIEW',
          'PUBLISHED',
          'REJECTED'
        ])
      },
      recent_activities: {
        recent_applications: recentApplicationsRaw.map((app) => ({
          id: app.id,
          application_name: app.application_name,
          image_url: app.image_url,
          application_type: app.application_type,
          development_status: app.development_status,
          approval_tier_target: app.approval_tier_target,
          project_id: app.project.id,
          project_name: app.project.project_name,
          division: app.project.function?.name ?? null,
          pic: app.pic,
          latest_version: app.versions[0] ?? null,
          updated_at: app.updated_at
        })),
        recent_approvals: recentApprovalsRaw.map((log) => ({
          id: log.id,
          approval_code: log.approval_code,
          tier_level: log.tier_level,
          action: log.action,
          comments: log.comments,
          approver: log.approver,
          version_id: log.version?.id ?? null,
          version_number: log.version?.version_number ?? null,
          application_id: log.version?.application?.id ?? null,
          application_name: log.version?.application?.application_name ?? null,
          project_name: log.version?.application?.project?.project_name ?? null,
          action_at: log.action_at
        }))
      }
    };
  }
}

export default DashboardService;
