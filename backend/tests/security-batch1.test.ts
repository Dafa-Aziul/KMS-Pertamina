import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { isSafePublicHttpsUrl } from '@/validations/documentation.validation';
import { requirePermission } from '@/middlewares/permission.middleware';
import { PermissionCache } from '@/utils/permission-cache';
import { PERMISSIONS } from '@/constants/permissions';
import { USER_STATUS } from '@/constants/status';

function invokeRequirePermission(
  permissionCode: string,
  effectiveRole: 'VIEWER' | 'MEMBER' | 'PIC'
): { nextCalled: boolean; statusCode: number; body: any } {
  let nextCalled = false;
  let statusCode = 200;
  let body: any = null;

  const req = {
    user: {
      userId: 'user-1',
      email: 'intern@pertamina.com',
      name: 'Intern',
      roleId: 'role-intern',
      roleCode: 'ROLE_INTERN',
      functionId: 'func-1'
    },
    appAccess: {
      is_pic: effectiveRole === 'PIC',
      is_pic_project: false,
      is_member: effectiveRole === 'MEMBER' || effectiveRole === 'PIC',
      effective_role_in_app: effectiveRole,
      can_update_application: effectiveRole === 'PIC',
      can_manage_members: effectiveRole === 'PIC',
      can_create_version: effectiveRole === 'PIC',
      can_delete_version: effectiveRole === 'PIC',
      can_submit_version: effectiveRole !== 'VIEWER',
      can_edit_sections: effectiveRole !== 'VIEWER'
    }
  } as unknown as Request;

  const res = {
    locals: {},
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    }
  } as unknown as Response;

  requirePermission(permissionCode)(req, res, () => {
    nextCalled = true;
  });

  return { nextCalled, statusCode, body };
}

describe('isSafePublicHttpsUrl (SSRF & token exfiltration guard)', () => {
  it('blocks IPv6 loopback, mapped IPv4, metadata IP, private IP, credentials, http, and non-allowlisted hosts', () => {
    const blocked = [
      'https://[::1]/a/b',
      'https://[::ffff:127.0.0.1]/a/b',
      'https://169.254.169.254/latest',
      'https://127.0.0.1/a/b',
      'https://evil.example.com/a/b',
      'https://user:pass@github.com/org/repo',
      'http://github.com/org/repo'
    ];
    for (const url of blocked) {
      assert.equal(isSafePublicHttpsUrl(url), false, `Expected blocked: ${url}`);
    }
  });

  it('allows valid HTTPS URLs on allowlisted Git hosts', () => {
    assert.equal(isSafePublicHttpsUrl('https://github.com/org/repo'), true);
    assert.equal(isSafePublicHttpsUrl('https://gitlab.com/org/repo'), true);
  });
});

describe('requirePermission contextual VIEWER & MEMBER guards', () => {
  it('blocks VIEWER from mutating unassigned applications even if role holds permission', () => {
    const blockedPerms = [
      PERMISSIONS.DOC_SECTION_ABOUT_EDIT,
      PERMISSIONS.DOC_SECTION_FILES_UPLOAD,
      PERMISSIONS.APPLICATION_DELETE,
      PERMISSIONS.VERSION_SUBMIT
    ];
    for (const perm of blockedPerms) {
      const result = invokeRequirePermission(perm, 'VIEWER');
      assert.equal(result.nextCalled, false, `VIEWER should be blocked for ${perm}`);
      assert.equal(result.statusCode, 403, `Expected 403 for VIEWER on ${perm}`);
    }
  });

  it('still blocks MEMBER from PIC-exclusive APPLICATION_UPDATE', () => {
    const result = invokeRequirePermission(PERMISSIONS.APPLICATION_UPDATE, 'MEMBER');
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 403);
  });
});

describe('PermissionCache user status & session invalidation', () => {
  it('flags inactive users and rejects tokens issued before invalidation', () => {
    const uid = 'test-user-security-batch1';
    PermissionCache.setUserStatus(uid, USER_STATUS.INACTIVE);
    assert.equal(PermissionCache.isUserInactive(uid), true);

    PermissionCache.invalidateUserSession(uid);
    const pastIat = Math.floor(Date.now() / 1000) - 60;
    const futureIat = Math.floor(Date.now() / 1000) + 60;
    assert.equal(PermissionCache.isTokenStale(uid, pastIat), true);
    assert.equal(PermissionCache.isTokenStale(uid, futureIat), false);
  });
});
