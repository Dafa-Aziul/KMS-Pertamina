import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  escapeHtml,
  highlightMatch,
  safeExternalUrl,
  injectCitationBadges,
} from '../app/utils/sanitize.ts'
import { resolveNotificationRoute } from '../app/utils/notification-resolver.ts'
import {
  validateEmail,
  validateSemVer,
  validateUrl,
  validatePasswordComplexity,
} from '../app/composables/useFormValidation.ts'

describe('sanitize.ts', () => {
  it('escapes HTML meta characters', () => {
    assert.equal(escapeHtml('<script>"a" & \'b\'</script>'), '&lt;script&gt;&quot;a&quot; &amp; &#039;b&#039;&lt;/script&gt;')
  })

  it('highlights matches without breaking HTML entities', () => {
    assert.equal(highlightMatch('A & B', 'a', 'h'), '<strong class="h">A</strong> &amp; B')
    assert.equal(highlightMatch('A & B', '&', 'h'), 'A <strong class="h">&amp;</strong> B')
    assert.equal(highlightMatch('<img src=x>', 'img', 'h').includes('<img'), false)
  })

  it('allows only http and https in safeExternalUrl', () => {
    assert.equal(safeExternalUrl('https://kms.pertamina.com/app?a=1'), 'https://kms.pertamina.com/app?a=1')
    assert.equal(safeExternalUrl('  http://localhost:5000  '), 'http://localhost:5000')
    assert.equal(safeExternalUrl('javascript:alert(1)'), null)
    assert.equal(safeExternalUrl('JAVASCRIPT:alert(1)'), null)
    assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), null)
    assert.equal(safeExternalUrl(''), null)
    assert.equal(safeExternalUrl(null), null)
    assert.equal(safeExternalUrl('not-a-url'), null)
  })

  it('injects citation badges only on plain text for known indices', () => {
    const html = '<p>Lihat [1] dan [99] di <code>arr[1]</code> serta <a href="https://x.com/a[1]">link</a></p><pre>x[1]</pre>'
    const out = injectCitationBadges(html, new Set([1]))
    assert.equal(
      out,
      '<p>Lihat <span class="inline-citation-badge" data-cite-index="1">[1]</span> dan [99] di <code>arr[1]</code> serta <a href="https://x.com/a[1]">link</a></p><pre>x[1]</pre>'
    )
  })
})

describe('notification-resolver.ts', () => {
  const base = {
    id: 'n1',
    title: 'Test',
    message: 'Msg',
    is_read: false,
    created_at: '2026-01-01T00:00:00.000Z',
  }

  it('routes RESOURCE_UNASSIGNED safely without 403 deep-links', () => {
    assert.deepEqual(
      resolveNotificationRoute({ ...base, type: 'RESOURCE_UNASSIGNED', reference_type: 'PROJECT', project_id: 'p1' }),
      { path: '/projects' }
    )
    assert.equal(
      resolveNotificationRoute({ ...base, type: 'RESOURCE_UNASSIGNED', application_id: 'a1' }),
      null
    )
  })

  it('routes version notifications to the expected tabs or approval inbox', () => {
    assert.deepEqual(
      resolveNotificationRoute({ ...base, type: 'APPROVAL_REQUIRED', application_id: 'a1', version_id: 'v1' }),
      { path: '/approvals' }
    )
    assert.deepEqual(
      resolveNotificationRoute({ ...base, type: 'DOCUMENT_UPLOADED_BY_MEMBER', application_id: 'a1', version_id: 'v1' }),
      { path: '/applications/a1', query: { version_id: 'v1', tab: 'documents' } }
    )
    assert.deepEqual(
      resolveNotificationRoute({ ...base, type: 'VERSION_APPROVED', application_id: 'a1', version_id: 'v1' }),
      { path: '/applications/a1', query: { version_id: 'v1', tab: 'verify' } }
    )
    assert.deepEqual(
      resolveNotificationRoute({ ...base, type: 'VERSION_DRAFT_CREATED', application_id: 'a1', version_id: 'v1' }),
      { path: '/applications/a1', query: { version_id: 'v1', tab: 'about' } }
    )
  })

  it('falls back to app, project, or null when metadata is incomplete', () => {
    assert.deepEqual(resolveNotificationRoute({ ...base, type: 'INFO', application_id: 'a1' }), { path: '/applications/a1' })
    assert.deepEqual(resolveNotificationRoute({ ...base, type: 'INFO', project_id: 'p1' }), { path: '/projects/p1' })
    assert.equal(resolveNotificationRoute({ ...base, type: 'INFO', version_id: 'v1' }), null)
    assert.equal(resolveNotificationRoute({ ...base, type: 'INFO' }), null)
  })
})

describe('useFormValidation.ts', () => {
  it('validates email, SemVer, http/https URL, and password complexity', () => {
    assert.equal(validateEmail('user@pertamina.com'), null)
    assert.notEqual(validateEmail('invalid-email'), null)

    assert.equal(validateSemVer('1.2.0'), null)
    assert.notEqual(validateSemVer('1.2'), null)

    assert.equal(validateUrl('https://kms.local/docs', true), null)
    assert.notEqual(validateUrl('javascript:alert(1)', true), null)

    assert.equal(validatePasswordComplexity('ValidPass1!'), null)
    assert.notEqual(validatePasswordComplexity('weak'), null)
  })
})
