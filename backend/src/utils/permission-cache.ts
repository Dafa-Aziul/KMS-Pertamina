import { prisma } from '@/config/database';

export class PermissionCache {
  private static cache = new Map<string, Set<string>>();
  private static inactiveUserIds = new Set<string>();
  private static userInvalidBefore = new Map<string, number>();

  static async initialize(): Promise<void> {
    try {
      const [rolePerms, inactiveUsers] = await Promise.all([
        prisma.role_permissions.findMany({
          include: { permission: true }
        }),
        prisma.users.findMany({
          where: { status: { not: 'ACTIVE' } },
          select: { id: true }
        })
      ]);

      this.cache.clear();
      this.inactiveUserIds.clear();

      for (const rp of rolePerms) {
        if (!this.cache.has(rp.role_id)) {
          this.cache.set(rp.role_id, new Set());
        }
        if (rp.permission?.permission_code) {
          this.cache.get(rp.role_id)!.add(rp.permission.permission_code);
        }
      }

      for (const u of inactiveUsers) {
        this.inactiveUserIds.add(u.id);
      }

      console.log(`[PermissionCache] Hydrated ${rolePerms.length} permissions across ${this.cache.size} roles (${this.inactiveUserIds.size} inactive users)`);
    } catch (err) {
      console.error('[PermissionCache] Failed to hydrate cache:', err);
      throw err;
    }
  }

  static hasPermission(roleId: string, permissionCode: string): boolean {
    const permissions = this.cache.get(roleId);
    return permissions ? permissions.has(permissionCode) : false;
  }

  static isUserInactive(userId: string): boolean {
    return this.inactiveUserIds.has(userId);
  }

  static setUserStatus(userId: string, status: string): void {
    if (status === 'ACTIVE') {
      this.inactiveUserIds.delete(userId);
    } else {
      this.inactiveUserIds.add(userId);
    }
  }

  private static readonly MAX_INVALIDATION_ENTRIES = 10_000;
  private static readonly INVALIDATION_TTL_SEC = 24 * 60 * 60;

  static invalidateUserSession(userId: string): void {
    const nowSec = Math.floor(Date.now() / 1000);
    const cutoff = nowSec - this.INVALIDATION_TTL_SEC;
    for (const [uid, ts] of this.userInvalidBefore.entries()) {
      if (ts < cutoff) {
        this.userInvalidBefore.delete(uid);
      }
    }
    this.userInvalidBefore.delete(userId);
    while (this.userInvalidBefore.size >= this.MAX_INVALIDATION_ENTRIES) {
      const oldestKey = this.userInvalidBefore.keys().next().value;
      if (!oldestKey) break;
      this.userInvalidBefore.delete(oldestKey);
    }
    this.userInvalidBefore.set(userId, nowSec);
  }

  static isTokenStale(userId: string, iatSeconds?: number): boolean {
    const invalidBeforeSec = this.userInvalidBefore.get(userId);
    if (!invalidBeforeSec) return false;
    return (iatSeconds ?? 0) < invalidBeforeSec;
  }

  static async refresh(): Promise<void> {
    await this.initialize();
  }

  static getRolePermissions(roleId: string): string[] {
    const permissions = this.cache.get(roleId);
    return permissions ? Array.from(permissions) : [];
  }
}

export default PermissionCache;
