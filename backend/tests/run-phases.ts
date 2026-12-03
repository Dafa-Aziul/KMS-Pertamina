import http from 'http';
import assert from 'assert';
import bcrypt from 'bcryptjs';
import app from '@/app';
import { prisma } from '@/config/database';
import { PermissionCache } from '@/utils/permission-cache';
import { deleteDirectorySafe } from '@/utils/file-hash';

// Minimal valid 1x1 PNG buffer for image upload tests
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// Minimal valid PDF buffer for document upload tests
const TINY_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n183\n%%EOF\n',
  'utf-8'
);

interface ApiCallOptions {
  method?: string;
  cookie?: string;
  body?: any;
  formData?: FormData;
}

let baseUrl = '';
let totalPassed = 0;

async function api(pathUrl: string, options: ApiCallOptions = {}) {
  const { method = 'GET', cookie, body, formData } = options;
  const headers: Record<string, string> = {};
  if (cookie) headers['Cookie'] = cookie;

  let reqBody: any;
  if (formData) {
    reqBody = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    reqBody = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${pathUrl}`, {
    method,
    headers,
    body: reqBody
  });

  const setCookie = res.headers.get('set-cookie') || '';
  const contentType = res.headers.get('content-type') || '';
  let json: any = null;
  let buffer: Buffer | null = null;

  if (contentType.includes('application/json')) {
    json = await res.json();
  } else {
    const arr = await res.arrayBuffer();
    buffer = Buffer.from(arr);
  }

  return { status: res.status, json, buffer, setCookie, headers: res.headers };
}

function extractCookie(setCookieHeader: string): string {
  const match = setCookieHeader.match(/kms_token=[^;]+/);
  return match ? match[0] : '';
}

function logStep(phase: number, stepName: string, status: number, detail = '') {
  totalPassed++;
  console.log(`[Phase ${phase}] PASS (${status}) ${stepName}${detail ? ` -> ${detail}` : ''}`);
}

async function ensureSeedData() {
  const admin = await prisma.users.findUnique({ where: { email: 'admin@kms.local' } });
  if (!admin) {
    throw new Error('Seed data not found. Run `npm run prisma:seed` first.');
  }
}

async function cleanupPreviousTestArtifacts() {
  // Clean up any leftover entities from previous test runs by prefix/email
  const testUsers = await prisma.users.findMany({
    where: { email: { endsWith: '@test-kms.local' } },
    select: { id: true }
  });
  const testUserIds = testUsers.map((u) => u.id);

  const testProjects = await prisma.projects.findMany({
    where: { project_name: { startsWith: '[TEST-KMS]' } },
    select: { id: true, applications: { select: { id: true } } }
  });

  for (const proj of testProjects) {
    for (const appItem of proj.applications) {
      deleteDirectorySafe(`storage/public/applications/${appItem.id}`);
      deleteDirectorySafe(`storage/private/applications/${appItem.id}`);
      await prisma.applications.delete({ where: { id: appItem.id } });
    }
    deleteDirectorySafe(`storage/public/projects/${proj.id}`);
    await prisma.projects.delete({ where: { id: proj.id } });
  }

  if (testUserIds.length > 0) {
    await prisma.notifications.deleteMany({
      where: { OR: [{ user_id: { in: testUserIds } }, { actor_id: { in: testUserIds } }] }
    });
    await prisma.users.deleteMany({ where: { id: { in: testUserIds } } });
  }

  await prisma.functions.deleteMany({
    where: { name: { startsWith: '[TEST-KMS]' } }
  });

  await prisma.roles.deleteMany({
    where: { role_code: { startsWith: 'ROLE_TEST_' } }
  });

  await PermissionCache.refresh();
}

async function main() {
  const targetPhaseArg = process.argv[2] ? Number(process.argv[2]) : null;
  console.log('[TestRunner] Initializing database connection and PermissionCache...');

  await prisma.$connect();
  await ensureSeedData();
  await cleanupPreviousTestArtifacts();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  console.log(`[TestRunner] Test server listening on ${baseUrl}`);

  try {
    // Shared state across phases
    let adminCookie = '';
    let vpCookie = '';
    let mgrCookie = '';
    let tlCookie = '';
    let picCookie = '';
    let internCookie = '';

    let testFunctionId = '';
    let tempFunctionId = '';
    let customRoleId = '';
    let vpUserId = '';
    let mgrUserId = '';
    let tlUserId = '';
    let picUserId = '';
    let internUserId = '';

    let testProjectId = '';
    let tempProjectId = '';
    let testAppId = '';
    let tempAppId = '';
    let version100Id = '';
    let version110Id = '';
    let docId = '';
    let featureId = '';

    // Phase 1: System health, authentication & dynamic RBAC
    console.log('\n[Phase 1] System Health, Auth & RBAC');

    const rootRes = await api('/');
    assert.strictEqual(rootRes.status, 200);
    assert.strictEqual(rootRes.json.data.status, 'ONLINE');
    logStep(1, 'GET /api/v1/', rootRes.status, rootRes.json.message);

    const healthRes = await api('/health');
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.json.data.status, 'ACTIVE');
    logStep(1, 'GET /api/v1/health', healthRes.status, healthRes.json.message);

    const badLoginRes = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@kms.local', password: 'WrongPassword!' }
    });
    assert.strictEqual(badLoginRes.status, 401);
    assert.strictEqual(badLoginRes.json.error, 'INVALID_CREDENTIALS');
    logStep(1, 'POST /api/v1/auth/login (invalid password rejected)', badLoginRes.status);

    const loginRes = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@kms.local', password: 'AdminPassword123!' }
    });
    assert.strictEqual(loginRes.status, 200);
    adminCookie = extractCookie(loginRes.setCookie);
    assert.ok(adminCookie.startsWith('kms_token='), 'HttpOnly kms_token cookie must be set');
    logStep(1, 'POST /api/v1/auth/login (Super Admin)', loginRes.status, loginRes.json.data.user.email);

    const meRes = await api('/auth/me', { cookie: adminCookie });
    assert.strictEqual(meRes.status, 200);
    assert.strictEqual(meRes.json.data.user.role, 'ROLE_SUPER_ADMIN');
    logStep(1, 'GET /api/v1/auth/me', meRes.status, meRes.json.data.user.role);

    const permsRes = await api('/roles/permissions', { cookie: adminCookie });
    assert.strictEqual(permsRes.status, 200);
    assert.ok(permsRes.json.data.total_permissions >= 39);
    logStep(1, 'GET /api/v1/roles/permissions', permsRes.status, `${permsRes.json.data.total_permissions} permissions`);

    const rolesListRes = await api('/roles', { cookie: adminCookie });
    assert.strictEqual(rolesListRes.status, 200);
    const rolesMap = new Map<string, string>();
    for (const r of rolesListRes.json.data) {
      rolesMap.set(r.role_code, r.id);
    }
    logStep(1, 'GET /api/v1/roles', rolesListRes.status, `${rolesListRes.json.data.length} roles`);

    const createRoleRes = await api('/roles', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        role_name: 'Test QA Intern',
        role_code: 'ROLE_TEST_INTERN',
        description: 'Custom dynamic role for automated testing',
        permission_codes: ['PROJECT_VIEW', 'APPLICATION_VIEW']
      }
    });
    assert.strictEqual(createRoleRes.status, 201);
    customRoleId = createRoleRes.json.data.id;
    logStep(1, 'POST /api/v1/roles', createRoleRes.status, createRoleRes.json.data.role_code);

    const getRoleRes = await api(`/roles/${customRoleId}`, { cookie: adminCookie });
    assert.strictEqual(getRoleRes.status, 200);
    logStep(1, 'GET /api/v1/roles/:roleId', getRoleRes.status);

    const updateRoleRes = await api(`/roles/${customRoleId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { role_name: 'Test QA Intern Updated', description: 'Updated description' }
    });
    assert.strictEqual(updateRoleRes.status, 200);
    logStep(1, 'PUT /api/v1/roles/:roleId', updateRoleRes.status);

    const updateRolePermsRes = await api(`/roles/${customRoleId}/permissions`, {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        permission_codes: ['PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW']
      }
    });
    assert.strictEqual(updateRolePermsRes.status, 200);
    logStep(1, 'PUT /api/v1/roles/:roleId/permissions (0ms cache refresh)', updateRolePermsRes.status);

    const createFnRes = await api('/functions', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: '[TEST-KMS] Divisi Digital Engineering',
        description: 'Divisi khusus pengujian integrasi'
      }
    });
    assert.strictEqual(createFnRes.status, 201);
    testFunctionId = createFnRes.json.data.id;
    logStep(1, 'POST /api/v1/functions', createFnRes.status, createFnRes.json.data.name);

    // Create 5 test users across hierarchy tiers
    const usersToCreate = [
      { key: 'vp', name: 'Test VP User', email: 'vp@test-kms.local', role_id: rolesMap.get('ROLE_VP')! },
      { key: 'mgr', name: 'Test Manager User', email: 'mgr@test-kms.local', role_id: rolesMap.get('ROLE_MANAGER')! },
      { key: 'tl', name: 'Test PIC Project', email: 'tl@test-kms.local', role_id: rolesMap.get('ROLE_PIC_PROJECT')! },
      { key: 'pic', name: 'Test PIC Lead Dev', email: 'pic@test-kms.local', role_id: rolesMap.get('ROLE_DEVELOPER')! },
      { key: 'intern', name: 'Test Intern User', email: 'intern@test-kms.local', role_id: customRoleId }
    ];

    for (const u of usersToCreate) {
      const res = await api('/users', {
        method: 'POST',
        cookie: adminCookie,
        body: {
          function_id: testFunctionId,
          role_id: u.role_id,
          name: u.name,
          email: u.email,
          password: 'TestPassword123!',
          job_title: u.name
        }
      });
      assert.strictEqual(res.status, 201);
      if (u.key === 'vp') vpUserId = res.json.data.id;
      if (u.key === 'mgr') mgrUserId = res.json.data.id;
      if (u.key === 'tl') tlUserId = res.json.data.id;
      if (u.key === 'pic') picUserId = res.json.data.id;
      if (u.key === 'intern') internUserId = res.json.data.id;
    }
    logStep(1, 'POST /api/v1/users (created VP, Manager, PIC Project, PIC, Intern)', 201);

    const listUsersRes = await api('/users?limit=10', { cookie: adminCookie });
    assert.strictEqual(listUsersRes.status, 200);
    logStep(1, 'GET /api/v1/users', listUsersRes.status, `total=${listUsersRes.json.meta.total_items}`);

    const userOptionsRes = await api('/users/options', { cookie: adminCookie });
    assert.strictEqual(userOptionsRes.status, 200);
    logStep(1, 'GET /api/v1/users/options', userOptionsRes.status, `${userOptionsRes.json.data.length} options`);

    const getUserRes = await api(`/users/${internUserId}`, { cookie: adminCookie });
    assert.strictEqual(getUserRes.status, 200);
    logStep(1, 'GET /api/v1/users/:userId', getUserRes.status);

    // Login all 5 users
    const loginUser = async (email: string) => {
      const r = await api('/auth/login', {
        method: 'POST',
        body: { email, password: 'TestPassword123!' }
      });
      assert.strictEqual(r.status, 200);
      return extractCookie(r.setCookie);
    };
    vpCookie = await loginUser('vp@test-kms.local');
    mgrCookie = await loginUser('mgr@test-kms.local');
    tlCookie = await loginUser('tl@test-kms.local');
    picCookie = await loginUser('pic@test-kms.local');
    internCookie = await loginUser('intern@test-kms.local');

    // Test user deactivation (INACTIVE) -> immediate 0ms authGuard rejection -> reactivate
    const deactivateRes = await api(`/users/${internUserId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { status: 'INACTIVE' }
    });
    assert.strictEqual(deactivateRes.status, 200);
    assert.strictEqual(deactivateRes.json.data.status, 'INACTIVE');

    const blockedMeRes = await api('/auth/me', { cookie: internCookie });
    assert.strictEqual(blockedMeRes.status, 403);
    assert.strictEqual(blockedMeRes.json.error, 'ACCOUNT_DEACTIVATED');
    logStep(1, 'PUT /api/v1/users/:userId (INACTIVE 0ms authGuard block verified)', blockedMeRes.status);

    const reactivateRes = await api(`/users/${internUserId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { status: 'ACTIVE' }
    });
    assert.strictEqual(reactivateRes.status, 200);
    internCookie = await loginUser('intern@test-kms.local');
    logStep(1, 'PUT /api/v1/users/:userId (reactivated ACTIVE)', reactivateRes.status);

    if (targetPhaseArg === 1) return;

    // Phase 2: Functions & projects hierarchy
    console.log('\n[Phase 2] Functions & Projects Hierarchy');

    const listFnRes = await api('/functions', { cookie: mgrCookie });
    assert.strictEqual(listFnRes.status, 200);
    logStep(2, 'GET /api/v1/functions', listFnRes.status);

    const getFnRes = await api(`/functions/${testFunctionId}`, { cookie: mgrCookie });
    assert.strictEqual(getFnRes.status, 200);
    logStep(2, 'GET /api/v1/functions/:functionId', getFnRes.status);

    const updateFnRes = await api(`/functions/${testFunctionId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { description: 'Deskripsi divisi diperbarui' }
    });
    assert.strictEqual(updateFnRes.status, 200);
    logStep(2, 'PUT /api/v1/functions/:functionId', updateFnRes.status);

    const createProjRes = await api('/projects', {
      method: 'POST',
      cookie: mgrCookie,
      body: {
        project_name: '[TEST-KMS] Core Enterprise Portal',
        function_id: testFunctionId,
        pic_project_id: tlUserId,
        manager_id: mgrUserId,
        vp_id: vpUserId,
        description: 'Proyek pengujian end-to-end KMS'
      }
    });
    assert.strictEqual(createProjRes.status, 201);
    testProjectId = createProjRes.json.data.id;
    logStep(2, 'POST /api/v1/projects', createProjRes.status, createProjRes.json.data.project_name);

    const listProjRes = await api('/projects', { cookie: mgrCookie });
    assert.strictEqual(listProjRes.status, 200);
    logStep(2, 'GET /api/v1/projects', listProjRes.status);

    const getProjRes = await api(`/projects/${testProjectId}`, { cookie: tlCookie });
    assert.strictEqual(getProjRes.status, 200);
    logStep(2, 'GET /api/v1/projects/:projectId', getProjRes.status);

    const updateProjRes = await api(`/projects/${testProjectId}`, {
      method: 'PUT',
      cookie: mgrCookie,
      body: { description: 'Deskripsi proyek telah diperbarui oleh Manager' }
    });
    assert.strictEqual(updateProjRes.status, 200);
    logStep(2, 'PUT /api/v1/projects/:projectId', updateProjRes.status);

    const projImgForm = new FormData();
    projImgForm.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'banner.png');
    const uploadBannerRes = await api(`/projects/${testProjectId}`, {
      method: 'PUT',
      cookie: mgrCookie,
      formData: projImgForm
    });
    assert.strictEqual(uploadBannerRes.status, 200);
    assert.ok(uploadBannerRes.json.data.image_url.includes('/storage/public/projects/'));
    logStep(2, 'PUT /api/v1/projects/:projectId (multipart image)', uploadBannerRes.status);

    // Verify clean 403 error message without hardcoded permission code
    const forbiddenDelRes = await api(`/projects/${testProjectId}`, {
      method: 'DELETE',
      cookie: mgrCookie
    });
    assert.strictEqual(forbiddenDelRes.status, 403);
    assert.strictEqual(
      forbiddenDelRes.json.message,
      'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.'
    );
    logStep(2, 'DELETE /api/v1/projects/:projectId (403 clean message verified)', forbiddenDelRes.status);

    if (targetPhaseArg === 2) return;

    // Phase 3: Applications & auto-init Version 1.0.0
    console.log('\n[Phase 3] Applications & Auto-Init Version 1.0.0');

    const createAppRes = await api('/applications', {
      method: 'POST',
      cookie: tlCookie,
      body: {
        project_id: testProjectId,
        application_name: '[TEST-KMS] Sistem Manajemen Pengetahuan',
        application_type: 'WEB_APPLICATION',
        pic_id: picUserId,
        approval_tier_target: 'VP',
        development_status: 'DEVELOPMENT',
        description: 'Aplikasi utama untuk pengujian siklus hidup versi KMS'
      }
    });
    assert.strictEqual(createAppRes.status, 201);
    testAppId = createAppRes.json.data.id;
    assert.strictEqual(createAppRes.json.data.versions_count, 1);
    logStep(3, 'POST /api/v1/applications (auto-created v1.0.0 DRAFT)', createAppRes.status, testAppId);

    const listAppsRes = await api('/applications', { cookie: picCookie });
    assert.strictEqual(listAppsRes.status, 200);
    logStep(3, 'GET /api/v1/applications', listAppsRes.status);

    const getAppRes = await api(`/applications/${testAppId}`, { cookie: picCookie });
    assert.strictEqual(getAppRes.status, 200);
    logStep(3, 'GET /api/v1/applications/:appId', getAppRes.status);

    const updateAppRes = await api(`/applications/${testAppId}`, {
      method: 'PUT',
      cookie: tlCookie,
      body: {
        development_status: 'PRODUCTION',
        description: 'Aplikasi telah diperbarui ke tahap produksi'
      }
    });
    assert.strictEqual(updateAppRes.status, 200);
    logStep(3, 'PUT /api/v1/applications/:appId', updateAppRes.status);

    const assignAppUsersRes = await api(`/applications/${testAppId}/users`, {
      method: 'POST',
      cookie: tlCookie,
      body: { user_ids: [internUserId] }
    });
    assert.strictEqual(assignAppUsersRes.status, 200);
    logStep(3, 'POST /api/v1/applications/:appId/users', assignAppUsersRes.status);

    // Verify Assignment-Driven Scoping: Intern assigned only to application can view parent project
    const internProjDetailRes = await api(`/projects/${testProjectId}`, { cookie: internCookie });
    assert.strictEqual(internProjDetailRes.status, 200);
    assert.strictEqual(internProjDetailRes.json.data.applications.length, 1);
    logStep(3, 'GET /api/v1/projects/:projectId (Intern assignment-driven scope verified)', internProjDetailRes.status);

    const removeAppUserRes = await api(`/applications/${testAppId}/users/${internUserId}`, {
      method: 'DELETE',
      cookie: tlCookie
    });
    assert.strictEqual(removeAppUserRes.status, 200);
    logStep(3, 'DELETE /api/v1/applications/:appId/users/:userId', removeAppUserRes.status);

    const syncUserAppRes = await api(`/users/${internUserId}/applications`, {
      method: 'POST',
      cookie: adminCookie,
      body: { application_ids: [testAppId] }
    });
    assert.strictEqual(syncUserAppRes.status, 200);
    logStep(3, 'POST /api/v1/users/:userId/applications', syncUserAppRes.status);

    const appIconForm = new FormData();
    appIconForm.append('icon', new Blob([TINY_PNG], { type: 'image/png' }), 'icon.png');
    const uploadIconRes = await api(`/applications/${testAppId}`, {
      method: 'PUT',
      cookie: tlCookie,
      formData: appIconForm
    });
    assert.strictEqual(uploadIconRes.status, 200);
    assert.ok(uploadIconRes.json.data.image_url.includes('/storage/public/applications/'));
    logStep(3, 'PUT /api/v1/applications/:appId (multipart icon)', uploadIconRes.status);

    const listVersRes = await api(`/applications/${testAppId}/versions`, { cookie: picCookie });
    assert.strictEqual(listVersRes.status, 200);
    assert.strictEqual(listVersRes.json.data.length, 1);
    version100Id = listVersRes.json.data[0].id;
    assert.strictEqual(listVersRes.json.data[0].version_number, '1.0.0');
    assert.strictEqual(listVersRes.json.data[0].status, 'DRAFT');
    logStep(3, 'GET /api/v1/applications/:appId/versions', listVersRes.status, version100Id);

    const getVerRes = await api(`/applications/${testAppId}/versions/${version100Id}`, { cookie: picCookie });
    assert.strictEqual(getVerRes.status, 200);
    assert.strictEqual(getVerRes.json.data.version_number, '1.0.0');
    logStep(3, 'GET /api/v1/applications/:appId/versions/:versionId', getVerRes.status);

    if (targetPhaseArg === 3) return;

    // Phase 4: 10 documentation sections & SHA-256 document upload
    console.log('\n[Phase 4] 10 Documentation Sections & SHA-256 Upload');
    const vBase = `/applications/${testAppId}/versions/${version100Id}`;

    // Section 1: About (POST & PUT)
    const s1PostRes = await api(`${vBase}/about`, {
      method: 'POST',
      cookie: picCookie,
      body: {
        overview: 'Ringkasan awal via POST.',
        objective: 'Tujuan awal via POST.',
        target_user: 'Pengguna Internal'
      }
    });
    assert.strictEqual(s1PostRes.status, 200);
    logStep(4, 'POST .../about (Section 1 create/upsert)', s1PostRes.status);

    const s1Res = await api(`${vBase}/about`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        overview: 'Platform terpadu pengelolaan pengetahuan teknis enterprise.',
        objective: 'Menjaga integritas dokumentasi arsitektur dengan tanda tangan kriptografi.',
        target_user: 'Engineer, PIC Project, Manager, dan VP'
      }
    });
    assert.strictEqual(s1Res.status, 200);
    logStep(4, 'PUT .../about (Section 1 update)', s1Res.status);

    // Section 2: Information (POST & PUT)
    const s2PostRes = await api(`${vBase}/information`, {
      method: 'POST',
      cookie: picCookie,
      body: { status: 'DEVELOPMENT', total_users: '100', developer: 'Tim Internal' }
    });
    assert.strictEqual(s2PostRes.status, 200);
    logStep(4, 'POST .../information (Section 2 create/upsert)', s2PostRes.status);

    const s2Res = await api(`${vBase}/information`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        status: 'ACTIVE',
        first_developed: '2026-01-15',
        last_updated: '2026-10-29',
        total_users: '1500+ Pengguna Internal',
        developer: 'Tim IT Digital Development'
      }
    });
    assert.strictEqual(s2Res.status, 200);
    logStep(4, 'PUT .../information (Section 2 update)', s2Res.status);

    // Section 3: Links (PUT, POST single, DELETE single)
    const s3Res = await api(`${vBase}/links`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        items: [
          { link_type: 'REPOSITORY', label: 'GitLab Enterprise', url: 'https://gitlab.internal.local/kms/backend' },
          { link_type: 'FIGMA', label: 'UI Design System', url: 'https://figma.com/file/kms-enterprise' }
        ]
      }
    });
    assert.strictEqual(s3Res.status, 200);
    logStep(4, 'PUT .../links (Section 3 batch replace)', s3Res.status);

    const s3PostRes = await api(`${vBase}/links`, {
      method: 'POST',
      cookie: picCookie,
      body: { link_type: 'SWAGGER', label: 'API Docs', url: 'https://api.internal.local/api-docs' }
    });
    assert.strictEqual(s3PostRes.status, 201);
    logStep(4, 'POST .../links (Section 3 add single link)', s3PostRes.status);

    const s3DelRes = await api(`${vBase}/links/${s3PostRes.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(s3DelRes.status, 200);
    logStep(4, 'DELETE .../links/:linkId (Section 3 delete link)', s3DelRes.status);

    // Section 4: Roles
    const s4PutRes = await api(`${vBase}/roles`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        items: [
          { role_name: 'Administrator', access_level: 'FULL_ACCESS', description: 'Pengelola penuh aplikasi' }
        ]
      }
    });
    assert.strictEqual(s4PutRes.status, 200);
    const appRole1Id = s4PutRes.json.data[0].id;
    logStep(4, 'PUT .../roles (Section 4 batch replace)', s4PutRes.status);

    const s4PostRes = await api(`${vBase}/roles`, {
      method: 'POST',
      cookie: picCookie,
      body: { role_name: 'Auditor', access_level: 'READ_ONLY', description: 'Pemeriksa jejak audit' }
    });
    assert.strictEqual(s4PostRes.status, 201);
    const tempAppRoleId = s4PostRes.json.data.id;
    logStep(4, 'POST .../roles (Section 4 add single role)', s4PostRes.status);

    const s4DelRes = await api(`${vBase}/roles/${tempAppRoleId}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(s4DelRes.status, 200);
    logStep(4, 'DELETE .../roles/:roleId (Section 4 delete role)', s4DelRes.status);

    // Section 4: Role Use Case multi-file upload (PNG + PDF)
    const roleUseCaseForm = new FormData();
    roleUseCaseForm.append('files', new Blob([TINY_PNG], { type: 'image/png' }), 'usecase-diagram.png');
    roleUseCaseForm.append('files', new Blob([TINY_PDF], { type: 'application/pdf' }), 'usecase-spec.pdf');

    const s4UploadRes = await api(`${vBase}/role-usecases`, {
      method: 'POST',
      cookie: picCookie,
      formData: roleUseCaseForm
    });
    assert.strictEqual(s4UploadRes.status, 201);
    assert.strictEqual(s4UploadRes.json.data.length, 2);
    const firstRoleUseCaseId = s4UploadRes.json.data[0].id;
    logStep(4, 'POST .../role-usecases (Section 4 multi-file PNG+PDF upload)', s4UploadRes.status);

    const s4ListUseCasesRes = await api(`${vBase}/role-usecases`, { cookie: picCookie });
    assert.strictEqual(s4ListUseCasesRes.status, 200);
    assert.strictEqual(s4ListUseCasesRes.json.data.length, 2);
    assert.strictEqual(typeof s4ListUseCasesRes.json.data[0].file_size, 'number');
    logStep(4, 'GET .../role-usecases (Section 4 list)', s4ListUseCasesRes.status);

    // Section 5: Features, Flows & Screens
    const s5CreateRes = await api(`${vBase}/features`, {
      method: 'POST',
      cookie: picCookie,
      body: {
        feature_name: 'Cryptographic Approval Engine',
        description: 'Persetujuan berjenjang 4-tier dengan HMAC-SHA256',
        build_date: '2026-06-01',
        last_updated: '2026-10-29',
        role_ids: [appRole1Id]
      }
    });
    assert.strictEqual(s5CreateRes.status, 201);
    featureId = s5CreateRes.json.data.id;
    logStep(4, 'POST .../features (Section 5 create feature)', s5CreateRes.status);

    const s5UpdateRes = await api(`${vBase}/features/${featureId}`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        feature_name: 'Cryptographic Approval & Audit Engine',
        description: 'Persetujuan berjenjang 4-tier dengan verifikasi SHA-256 otomatis',
        role_ids: [appRole1Id]
      }
    });
    assert.strictEqual(s5UpdateRes.status, 200);
    logStep(4, 'PUT .../features/:featureId (Section 5 update feature)', s5UpdateRes.status);

    // Add 2 flows, delete 1, keep 1
    const makeFlowForm = (name: string) => {
      const fd = new FormData();
      fd.append('flow_name', name);
      fd.append('flow_type', 'SEQUENCE_DIAGRAM');
      fd.append('source_url', 'https://mermaid.live/kms-flow');
      fd.append('description', 'Alur sekuensial persetujuan');
      fd.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'flow.png');
      return fd;
    };
    const flow1Res = await api(`${vBase}/features/${featureId}/flows`, {
      method: 'POST',
      cookie: picCookie,
      formData: makeFlowForm('Alur Utama Approval')
    });
    assert.strictEqual(flow1Res.status, 201);
    logStep(4, 'POST .../features/:featureId/flows (Section 5 upload flow)', flow1Res.status);

    const flow2Res = await api(`${vBase}/features/${featureId}/flows`, {
      method: 'POST',
      cookie: picCookie,
      formData: makeFlowForm('Alur Sementara')
    });
    assert.strictEqual(flow2Res.status, 201);
    const delFlowRes = await api(`${vBase}/features/${featureId}/flows/${flow2Res.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(delFlowRes.status, 200);
    logStep(4, 'DELETE .../features/:featureId/flows/:flowId', delFlowRes.status);

    // Add 2 screens, delete 1, keep 1
    const makeScreenForm = (name: string) => {
      const fd = new FormData();
      fd.append('screen_name', name);
      fd.append('description', 'Tampilan antarmuka persetujuan');
      fd.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'screen.png');
      return fd;
    };
    const screen1Res = await api(`${vBase}/features/${featureId}/screens`, {
      method: 'POST',
      cookie: picCookie,
      formData: makeScreenForm('Halaman Inbox Approval')
    });
    assert.strictEqual(screen1Res.status, 201);
    logStep(4, 'POST .../features/:featureId/screens (Section 5 upload screen)', screen1Res.status);

    const screen2Res = await api(`${vBase}/features/${featureId}/screens`, {
      method: 'POST',
      cookie: picCookie,
      formData: makeScreenForm('Layar Sementara')
    });
    assert.strictEqual(screen2Res.status, 201);
    const delScreenRes = await api(`${vBase}/features/${featureId}/screens/${screen2Res.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(delScreenRes.status, 200);
    logStep(4, 'DELETE .../features/:featureId/screens/:screenId', delScreenRes.status);

    // Section 6: Architecture (PUT, POST single, DELETE single)
    const s6Res = await api(`${vBase}/architecture`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        items: [
          { layer_order: 1, layer_name: 'API Gateway & Guards', layer_type: 'PRESENTATION', description: 'Express + JWT + PBAC' },
          { layer_order: 2, layer_name: 'Domain Services', layer_type: 'BUSINESS', description: 'Clean Architecture 4-Pillar' }
        ]
      }
    });
    assert.strictEqual(s6Res.status, 200);
    logStep(4, 'PUT .../architecture (Section 6 batch replace)', s6Res.status);

    const s6PostRes = await api(`${vBase}/architecture`, {
      method: 'POST',
      cookie: picCookie,
      body: { layer_order: 3, layer_name: 'Data Access Layer', layer_type: 'PERSISTENCE', description: 'Prisma ORM' }
    });
    assert.strictEqual(s6PostRes.status, 201);
    logStep(4, 'POST .../architecture (Section 6 add single layer)', s6PostRes.status);

    const s6DelRes = await api(`${vBase}/architecture/${s6PostRes.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(s6DelRes.status, 200);
    logStep(4, 'DELETE .../architecture/:layerId (Section 6 delete layer)', s6DelRes.status);

    // Section 7: Tech Stacks (PUT, POST single, DELETE single)
    const s7Res = await api(`${vBase}/tech-stacks`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        items: [
          { category: 'Backend', technology_name: 'Node.js & TypeScript', value: 'v20.x / v5.6' },
          { category: 'Database', technology_name: 'MySQL & Prisma ORM', value: 'v8.0 / v5.20' }
        ]
      }
    });
    assert.strictEqual(s7Res.status, 200);
    logStep(4, 'PUT .../tech-stacks (Section 7 batch replace)', s7Res.status);

    const s7PostRes = await api(`${vBase}/tech-stacks`, {
      method: 'POST',
      cookie: picCookie,
      body: { category: 'Realtime', technology_name: 'Server-Sent Events', value: 'Native HTTP/1.1' }
    });
    assert.strictEqual(s7PostRes.status, 201);
    logStep(4, 'POST .../tech-stacks (Section 7 add single item)', s7PostRes.status);

    const s7DelRes = await api(`${vBase}/tech-stacks/${s7PostRes.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(s7DelRes.status, 200);
    logStep(4, 'DELETE .../tech-stacks/:techId (Section 7 delete item)', s7DelRes.status);

    // Section 8: History (PUT, POST single, DELETE single)
    const s8Res = await api(`${vBase}/history`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        items: [
          { history_date: '2026-10-29', title: 'Rilis Perdana v1.0.0', description: 'Inisialisasi arsitektur KMS v2.0' }
        ]
      }
    });
    assert.strictEqual(s8Res.status, 200);
    logStep(4, 'PUT .../history (Section 8 batch replace)', s8Res.status);

    const s8PostRes = await api(`${vBase}/history`, {
      method: 'POST',
      cookie: picCookie,
      body: { history_date: '2026-10-30', title: 'Patch Keamanan', description: 'Penambahan audit SHA-256' }
    });
    assert.strictEqual(s8PostRes.status, 201);
    logStep(4, 'POST .../history (Section 8 add single history)', s8PostRes.status);

    const s8DelRes = await api(`${vBase}/history/${s8PostRes.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(s8DelRes.status, 200);
    logStep(4, 'DELETE .../history/:historyId (Section 8 delete history)', s8DelRes.status);

    // Section 9: Team (PUT, POST single, DELETE single)
    const s9Res = await api(`${vBase}/team`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        items: [
          { role: 'Lead Backend Developer', name: 'Test PIC Lead Dev', contact: 'pic@test-kms.local' }
        ]
      }
    });
    assert.strictEqual(s9Res.status, 200);
    logStep(4, 'PUT .../team (Section 9 batch replace)', s9Res.status);

    const s9PostRes = await api(`${vBase}/team`, {
      method: 'POST',
      cookie: picCookie,
      body: { role: 'QA Engineer', name: 'Test QA Intern', contact: 'intern@test-kms.local' }
    });
    assert.strictEqual(s9PostRes.status, 201);
    logStep(4, 'POST .../team (Section 9 add single member)', s9PostRes.status);

    const s9DelRes = await api(`${vBase}/team/${s9PostRes.json.data.id}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(s9DelRes.status, 200);
    logStep(4, 'DELETE .../team/:memberId (Section 9 delete member)', s9DelRes.status);

    // Section 10: Documents (Upload PDF + SHA-256 Checksum + Download)
    const docForm = new FormData();
    docForm.append('document_name', 'Dokumen Spesifikasi Teknis FSD');
    docForm.append('category', 'FSD');
    docForm.append('version_number', '1.0.0');
    docForm.append('summary', 'Spesifikasi fungsional dan kriptografi KMS');
    docForm.append('total_pages', '12');
    docForm.append('file', new Blob([TINY_PDF], { type: 'application/pdf' }), 'fsd-kms-v1.pdf');

    const s10UploadRes = await api(`${vBase}/documents`, {
      method: 'POST',
      cookie: picCookie,
      formData: docForm
    });
    assert.strictEqual(s10UploadRes.status, 201);
    docId = s10UploadRes.json.data.id;
    assert.strictEqual(s10UploadRes.json.data.file_hash.length, 64, 'SHA-256 hash must be 64 hex chars');
    logStep(4, 'POST .../documents (Section 10 upload + SHA-256)', s10UploadRes.status, s10UploadRes.json.data.file_hash.slice(0, 16) + '...');

    const s10ListRes = await api(`${vBase}/documents`, { cookie: picCookie });
    assert.strictEqual(s10ListRes.status, 200);
    assert.strictEqual(s10ListRes.json.data.length, 1);
    logStep(4, 'GET .../documents (Section 10 list)', s10ListRes.status);

    const s10DownloadRes = await api(`${vBase}/documents/${docId}/download`, { cookie: picCookie });
    assert.strictEqual(s10DownloadRes.status, 200);
    assert.ok(s10DownloadRes.buffer && s10DownloadRes.buffer.length === TINY_PDF.length);
    logStep(4, 'GET .../documents/:docId/download (Section 10 binary stream)', s10DownloadRes.status, `${s10DownloadRes.buffer?.length} bytes`);

    const allSectionsRes = await api(`${vBase}/sections`, { cookie: picCookie });
    assert.strictEqual(allSectionsRes.status, 200);
    assert.ok(allSectionsRes.json.data.sections.about);
    assert.strictEqual(allSectionsRes.json.data.sections.role_use_cases.length, 2);
    assert.strictEqual(allSectionsRes.json.data.sections.documents.length, 1);
    logStep(4, 'GET .../sections (Bulk fetch all 10 sections)', allSectionsRes.status);

    if (targetPhaseArg === 4) return;

    // Phase 5: Multi-tier approval engine, crypto integrity & publish
    console.log('\n[Phase 5] Approval Engine, Crypto Integrity & Publish');

    // Submit v1.0.0 by PIC (Tier 1 auto-approved -> IN_REVIEW)
    const submit1Res = await api(`${vBase}/submit`, {
      method: 'POST',
      cookie: picCookie,
      body: { comments: 'Pengajuan awal v1.0.0 oleh PIC Utama' }
    });
    assert.strictEqual(submit1Res.status, 200);
    assert.strictEqual(submit1Res.json.data.status, 'IN_REVIEW');
    logStep(5, 'POST .../submit (PIC submit -> IN_REVIEW)', submit1Res.status);

    // Immutability check on IN_REVIEW for role-usecases (POST & DELETE)
    const inReviewUploadForm = new FormData();
    inReviewUploadForm.append('files', new Blob([TINY_PNG], { type: 'image/png' }), 'blocked.png');
    const inReviewUploadRes = await api(`${vBase}/role-usecases`, {
      method: 'POST',
      cookie: picCookie,
      formData: inReviewUploadForm
    });
    assert.strictEqual(inReviewUploadRes.status, 422);
    assert.strictEqual(inReviewUploadRes.json.error, 'IMMUTABLE_VERSION');
    logStep(5, 'POST .../role-usecases on IN_REVIEW blocked (422 IMMUTABLE_VERSION)', inReviewUploadRes.status);

    const inReviewDelUseCaseRes = await api(`${vBase}/role-usecases/${firstRoleUseCaseId}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(inReviewDelUseCaseRes.status, 422);
    assert.strictEqual(inReviewDelUseCaseRes.json.error, 'IMMUTABLE_VERSION');
    logStep(5, 'DELETE .../role-usecases/:id on IN_REVIEW blocked (422 IMMUTABLE_VERSION)', inReviewDelUseCaseRes.status);

    // Tier 1 (PIC) explicitly approves so review advances to Tier 2 (PIC_PROJECT)
    const approvePic1Res = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: picCookie,
      body: { action: 'APPROVED', comments: 'Verifikasi Tier 1 PIC disetujui.' }
    });
    assert.strictEqual(approvePic1Res.status, 200);
    assert.strictEqual(approvePic1Res.json.data.next_pending_tier, 'PIC_PROJECT');
    logStep(5, 'POST /api/v1/approvals/:versionId/action (Tier 1 PIC APPROVED)', approvePic1Res.status);

    // Check Pending Approvals Inbox for PIC Project (my_turn)
    const pendingTlRes = await api('/approvals/pending?mode=my_turn', { cookie: tlCookie });
    assert.strictEqual(pendingTlRes.status, 200);
    assert.ok(pendingTlRes.json.data.some((item: any) => item.version_id === version100Id));
    logStep(5, 'GET /api/v1/approvals/pending?mode=my_turn (PIC Project inbox)', pendingTlRes.status);

    // Out-of-turn check: Manager attempts to approve while pending tier is PIC_PROJECT
    const outOfTurnRes = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: mgrCookie,
      body: { action: 'APPROVED', comments: 'Coba lompat tier' }
    });
    assert.strictEqual(outOfTurnRes.status, 403);
    assert.strictEqual(outOfTurnRes.json.error, 'FORBIDDEN_RESOURCE');
    logStep(5, 'POST /api/v1/approvals/:versionId/action (out-of-turn blocked)', outOfTurnRes.status);

    // Rejection cycle test: PIC Project rejects -> status becomes REJECTED
    const rejectTlRes = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: tlCookie,
      body: { action: 'REJECTED', comments: 'Mohon lengkapi deskripsi ringkasan aplikasi terlebih dahulu.' }
    });
    assert.strictEqual(rejectTlRes.status, 200);
    assert.strictEqual(rejectTlRes.json.data.current_status, 'REJECTED');
    logStep(5, 'POST /api/v1/approvals/:versionId/action (Tier 2 REJECTED cycle)', rejectTlRes.status);

    // PIC updates About on REJECTED version and resubmits
    const reviseAboutRes = await api(`${vBase}/about`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        overview: 'Platform terpadu pengelolaan pengetahuan teknis enterprise (Revisi v1).',
        objective: 'Menjaga integritas dokumentasi arsitektur dengan tanda tangan kriptografi.',
        target_user: 'Engineer, PIC Project, Manager, dan VP'
      }
    });
    assert.strictEqual(reviseAboutRes.status, 200);

    const resubmitRes = await api(`${vBase}/submit`, {
      method: 'POST',
      cookie: picCookie,
      body: { comments: 'Pengajuan ulang setelah revisi catatan PIC Project' }
    });
    assert.strictEqual(resubmitRes.status, 200);
    assert.strictEqual(resubmitRes.json.data.status, 'IN_REVIEW');
    logStep(5, 'POST .../submit (PIC resubmit after revision -> IN_REVIEW)', resubmitRes.status);

    // Tier 1 (PIC) approves in new cycle after revision
    const approvePic2Res = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: picCookie,
      body: { action: 'APPROVED', comments: 'Revisi telah lengkap dan diverifikasi Tier 1 PIC.' }
    });
    assert.strictEqual(approvePic2Res.status, 200);
    assert.strictEqual(approvePic2Res.json.data.next_pending_tier, 'PIC_PROJECT');
    logStep(5, 'POST /api/v1/approvals/:versionId/action (Tier 1 PIC APPROVED cycle 2)', approvePic2Res.status);

    // Tier 2 (PIC Project) approves
    const approveTlRes = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: tlCookie,
      body: { action: 'APPROVED', comments: 'Dokumentasi teknis sudah sesuai standar Tier 2.' }
    });
    assert.strictEqual(approveTlRes.status, 200);
    assert.strictEqual(approveTlRes.json.data.current_status, 'IN_REVIEW');
    assert.strictEqual(approveTlRes.json.data.next_pending_tier, 'MANAGER');
    logStep(5, 'POST /api/v1/approvals/:versionId/action (Tier 2 PIC_PROJECT APPROVED)', approveTlRes.status);

    // Tier 3 (Manager) approves
    const approveMgrRes = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: mgrCookie,
      body: { action: 'APPROVED', comments: 'Disetujui tingkat departemen Tier 3.' }
    });
    assert.strictEqual(approveMgrRes.status, 200);
    assert.strictEqual(approveMgrRes.json.data.current_status, 'IN_REVIEW');
    assert.strictEqual(approveMgrRes.json.data.next_pending_tier, 'VP');
    logStep(5, 'POST /api/v1/approvals/:versionId/action (Tier 3 Manager APPROVED)', approveMgrRes.status);

    // Tier 4 (VP) approves -> Auto-transitions to PUBLISHED & is_active = true
    const approveVpRes = await api(`/approvals/${version100Id}/action`, {
      method: 'POST',
      cookie: vpCookie,
      body: { action: 'APPROVED', comments: 'Disetujui penuh tingkat divisi VP Tier 4.' }
    });
    assert.strictEqual(approveVpRes.status, 200);
    assert.strictEqual(approveVpRes.json.data.current_status, 'PUBLISHED');
    assert.strictEqual(approveVpRes.json.data.auto_published, true);
    logStep(5, 'POST /api/v1/approvals/:versionId/action (Tier 4 VP APPROVED -> PUBLISHED)', approveVpRes.status);

    // Immutability check on PUBLISHED version
    const immutableEditRes = await api(`${vBase}/about`, {
      method: 'PUT',
      cookie: picCookie,
      body: {
        overview: 'Coba ubah versi published',
        objective: 'Harus ditolak oleh VersionHelper',
        target_user: 'Semua'
      }
    });
    assert.strictEqual(immutableEditRes.status, 422);
    assert.strictEqual(immutableEditRes.json.error, 'IMMUTABLE_VERSION');
    logStep(5, 'PUT .../about on PUBLISHED version blocked (422 IMMUTABLE_VERSION)', immutableEditRes.status);

    const immutableDelRes = await api(vBase, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(immutableDelRes.status, 400);
    assert.strictEqual(immutableDelRes.json.error, 'CANNOT_DELETE_PUBLISHED_VERSION');
    logStep(5, 'DELETE .../versions/:versionId on PUBLISHED blocked (400)', immutableDelRes.status);

    // List Approval Audit Logs
    const logsRes = await api(`/approvals?version_id=${version100Id}`, { cookie: vpCookie });
    assert.strictEqual(logsRes.status, 200);
    assert.ok(logsRes.json.data.length >= 6);
    logStep(5, 'GET /api/v1/approvals (audit trail logs)', logsRes.status, `${logsRes.json.data.length} logs`);

    // Cryptographic Integrity Verification
    const verifyRes = await api(`/approvals/${version100Id}/verify`, { cookie: vpCookie });
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.json.data.is_verified, true);
    assert.strictEqual(verifyRes.json.data.integrity_status, 'INTEGRITY_VALID');
    logStep(5, 'GET /api/v1/approvals/:versionId/verify (HMAC-SHA256 verified)', verifyRes.status, verifyRes.json.data.integrity_status);

    if (targetPhaseArg === 5) return;

    // Phase 6: Deep-clone (addVersion), mindmap, search, dashboard, notifications & cleanup
    console.log('\n[Phase 6] Deep-Clone, Mindmap, Search, Dashboard, Notifications & Cleanup');

    // Deep-clone v1.0.0 -> v1.1.0 DRAFT
    const addVerRes = await api(`/applications/${testAppId}/versions`, {
      method: 'POST',
      cookie: picCookie,
      body: {
        version_number: '1.1.0',
        change_note: 'Penambahan modul integrasi SSO pada v1.1.0'
      }
    });
    assert.strictEqual(addVerRes.status, 201);
    version110Id = addVerRes.json.data.id;
    assert.strictEqual(addVerRes.json.data.status, 'DRAFT');
    logStep(6, 'POST /api/v1/applications/:appId/versions (addVersion deep-clone 1.1.0)', addVerRes.status);

    // Verify all 10 sections were deep-cloned into v1.1.0
    const clonedSectionsRes = await api(`/applications/${testAppId}/versions/${version110Id}/sections`, {
      cookie: picCookie
    });
    assert.strictEqual(clonedSectionsRes.status, 200);
    assert.strictEqual(clonedSectionsRes.json.data.sections.links.length, 2);
    assert.strictEqual(clonedSectionsRes.json.data.sections.role_use_cases.length, 2);
    assert.ok(clonedSectionsRes.json.data.sections.role_use_cases[0].file_url.includes(`/versions/${version110Id}/role-usecases/`));
    assert.strictEqual(clonedSectionsRes.json.data.sections.features.length, 1);
    assert.strictEqual(clonedSectionsRes.json.data.sections.documents.length, 1);
    assert.notStrictEqual(clonedSectionsRes.json.data.sections.features[0].id, featureId, 'Cloned feature must have a new UUID');
    logStep(6, 'GET .../versions/:v110Id/sections (deep-clone integrity verified)', clonedSectionsRes.status);

    // Single-Pipeline rule: cannot create v1.2.0 while v1.1.0 is DRAFT
    const duplicateDraftRes = await api(`/applications/${testAppId}/versions`, {
      method: 'POST',
      cookie: picCookie,
      body: {
        version_number: '1.2.0',
        change_note: 'Harus ditolak karena v1.1.0 masih berjalan'
      }
    });
    assert.strictEqual(duplicateDraftRes.status, 400);
    assert.strictEqual(duplicateDraftRes.json.error, 'ACTIVE_DRAFT_EXISTS');
    logStep(6, 'POST .../versions (Single-Pipeline guard ACTIVE_DRAFT_EXISTS verified)', duplicateDraftRes.status);

    // Virtual Mindmap (active published version & specific version)
    const mindmapActiveRes = await api(`/applications/${testAppId}/mindmap`, { cookie: picCookie });
    assert.strictEqual(mindmapActiveRes.status, 200);
    assert.ok(mindmapActiveRes.json.data.branches.users);
    assert.ok(mindmapActiveRes.json.data.branches.features);
    assert.ok(mindmapActiveRes.json.data.branches.technology);
    assert.ok(mindmapActiveRes.json.data.branches.documents);
    logStep(6, 'GET /api/v1/applications/:appId/mindmap (active v1.0.0)', mindmapActiveRes.status);

    const mindmapVerRes = await api(`/applications/${testAppId}/versions/${version110Id}/mindmap`, { cookie: picCookie });
    assert.strictEqual(mindmapVerRes.status, 200);
    logStep(6, 'GET /api/v1/applications/:appId/versions/:versionId/mindmap (v1.1.0)', mindmapVerRes.status);

    // Global Omnibox Search
    const searchRes = await api('/search?q=KMS&limit=5', { cookie: picCookie });
    assert.strictEqual(searchRes.status, 200);
    assert.ok(searchRes.json.data.total_matches >= 1);
    logStep(6, 'GET /api/v1/search?q=KMS', searchRes.status, `${searchRes.json.data.total_matches} matches`);

    // Executive Dashboard Summary
    const dashRes = await api('/dashboard/summary', { cookie: vpCookie });
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.json.data.counts);
    logStep(6, 'GET /api/v1/dashboard/summary', dashRes.status);

    // Hybrid Notifications (MySQL + SSE Stream)
    const notifListRes = await api('/notifications', { cookie: picCookie });
    assert.strictEqual(notifListRes.status, 200);
    assert.ok(notifListRes.json.data.items.length >= 1, 'PIC should have received workflow notifications');
    const firstNotifId = notifListRes.json.data.items[0].id;
    logStep(6, 'GET /api/v1/notifications', notifListRes.status, `unread=${notifListRes.json.data.unread_count}`);

    const markOneReadRes = await api(`/notifications/${firstNotifId}/read`, {
      method: 'PATCH',
      cookie: picCookie
    });
    assert.strictEqual(markOneReadRes.status, 200);
    logStep(6, 'PATCH /api/v1/notifications/:notificationId/read', markOneReadRes.status);

    const markAllReadRes = await api('/notifications/read-all', {
      method: 'PATCH',
      cookie: picCookie
    });
    assert.strictEqual(markAllReadRes.status, 200);
    logStep(6, 'PATCH /api/v1/notifications/read-all', markAllReadRes.status);

    const delNotifRes = await api(`/notifications/${firstNotifId}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(delNotifRes.status, 200);
    logStep(6, 'DELETE /api/v1/notifications/:notificationId', delNotifRes.status);

    // Test SSE Live Stream endpoint handshake
    const sseController = new AbortController();
    const sseRes = await fetch(`${baseUrl}/notifications/stream`, {
      headers: { Cookie: picCookie },
      signal: sseController.signal
    });
    assert.strictEqual(sseRes.status, 200);
    assert.ok(sseRes.headers.get('content-type')?.includes('text/event-stream'));
    sseController.abort();
    logStep(6, 'GET /api/v1/notifications/stream (SSE handshake verified)', sseRes.status);

    // Delete endpoints on draft v1.1.0
    const clonedDocId = clonedSectionsRes.json.data.sections.documents[0].id;
    const clonedFeatId = clonedSectionsRes.json.data.sections.features[0].id;
    const clonedRoleUseCaseId = clonedSectionsRes.json.data.sections.role_use_cases[0].id;

    const delRoleUseCaseRes = await api(`/applications/${testAppId}/versions/${version110Id}/role-usecases/${clonedRoleUseCaseId}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(delRoleUseCaseRes.status, 200);
    logStep(6, 'DELETE .../versions/:v110Id/role-usecases/:attachmentId', delRoleUseCaseRes.status);

    const delDocRes = await api(`/applications/${testAppId}/versions/${version110Id}/documents/${clonedDocId}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(delDocRes.status, 200);
    logStep(6, 'DELETE .../versions/:v110Id/documents/:docId', delDocRes.status);

    const delFeatRes = await api(`/applications/${testAppId}/versions/${version110Id}/features/${clonedFeatId}`, {
      method: 'DELETE',
      cookie: picCookie
    });
    assert.strictEqual(delFeatRes.status, 200);
    logStep(6, 'DELETE .../versions/:v110Id/features/:featureId', delFeatRes.status);

    const delDraftVerRes = await api(`/applications/${testAppId}/versions/${version110Id}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delDraftVerRes.status, 200);
    logStep(6, 'DELETE /api/v1/applications/:appId/versions/:versionId (draft v1.1.0 deleted)', delDraftVerRes.status);

    // Verify published application cannot be deleted
    const delPubAppRes = await api(`/applications/${testAppId}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delPubAppRes.status, 400);
    assert.strictEqual(delPubAppRes.json.error, 'APPLICATION_HAS_PUBLISHED_VERSIONS');
    logStep(6, 'DELETE /api/v1/applications/:appId (published app protected)', delPubAppRes.status);

    // Create & delete unpublished application, project, function, user, role
    const createTempFnRes = await api('/functions', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: '[TEST-KMS] Divisi Sementara' }
    });
    tempFunctionId = createTempFnRes.json.data.id;

    const createTempProjRes = await api('/projects', {
      method: 'POST',
      cookie: adminCookie,
      body: { project_name: '[TEST-KMS] Proyek Sementara', function_id: tempFunctionId }
    });
    tempProjectId = createTempProjRes.json.data.id;

    const createTempAppRes = await api('/applications', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        project_id: tempProjectId,
        application_name: '[TEST-KMS] Aplikasi Sementara',
        application_type: 'BACKEND_SERVICE',
        pic_id: picUserId
      }
    });
    tempAppId = createTempAppRes.json.data.id;

    const delTempAppRes = await api(`/applications/${tempAppId}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delTempAppRes.status, 200);
    logStep(6, 'DELETE /api/v1/applications/:appId (unpublished app deleted)', delTempAppRes.status);

    const delTempProjRes = await api(`/projects/${tempProjectId}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delTempProjRes.status, 200);
    logStep(6, 'DELETE /api/v1/projects/:projectId', delTempProjRes.status);

    const delTempFnRes = await api(`/functions/${tempFunctionId}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delTempFnRes.status, 200);
    logStep(6, 'DELETE /api/v1/functions/:functionId', delTempFnRes.status);

    const delInternUserRes = await api(`/users/${internUserId}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delInternUserRes.status, 200);
    logStep(6, 'DELETE /api/v1/users/:userId', delInternUserRes.status);

    const delRoleRes = await api(`/roles/${customRoleId}`, {
      method: 'DELETE',
      cookie: adminCookie
    });
    assert.strictEqual(delRoleRes.status, 200);
    logStep(6, 'DELETE /api/v1/roles/:roleId', delRoleRes.status);

    const logoutRes = await api('/auth/logout', {
      method: 'POST',
      cookie: adminCookie
    });
    assert.strictEqual(logoutRes.status, 200);
    logStep(6, 'POST /api/v1/auth/logout', logoutRes.status);

    console.log(`\n[TestRunner] ALL TESTS PASSED (${totalPassed} checks verified across all phases)`);
  } finally {
    await cleanupPreviousTestArtifacts();
    server.closeAllConnections();
    server.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('\n[TestRunner] TEST FAILED:', err);
  process.exit(1);
});
