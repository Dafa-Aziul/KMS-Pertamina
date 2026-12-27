---
name: kms-product-tour
description: >-
  Use this skill when implementing, extending, styling, or debugging the Driver.js Interactive
  Product Tour in the KMS Nuxt 4 frontend, including RBAC/PBAC + Contextual PIC (`user_access`)
  step filtering, DOM visibility guards, `data-tour` anchor contracts, hybrid DB (`users.completed_tours`
  via `PATCH /api/v1/auth/tour-progress`) + `localStorage` fallback persistence, Pertamina Corporate popover
  theming, and auto-start/manual replay lifecycles.
---

# KMS Interactive Product Tour Runbook (`kms-product-tour`)

This skill defines the architecture, TypeScript contracts, RBAC-aware filtering rules, `data-tour` anchor conventions, persistence schema, and Pertamina Corporate styling guidelines for the **Driver.js Interactive Product Tour** in `frontend/`.

---

## 1. High-Level Architecture (Client-Only, RBAC & Context-Aware)

The KMS Product Tour runs strictly on the browser (`import.meta.client`) inside the Nuxt 4 / Vue 3 SPA so it remains 100% SSR-safe. Every step is evaluated against the authenticated user's **Dynamic PBAC permissions**, **organizational role**, **contextual application access (`app.user_access`)**, and **actual DOM visibility** before being passed to `driver.js`.

```mermaid
flowchart LR
    PAGE["Route / Page Loaded\n(isLoading === false)"] --> CTX["Build TourContext\n(useAuth + app.user_access + versionStatus)"]
    CTX --> GUARD{"Auto-start Eligible?\n(not in completed_tours / localStorage\n& no active modal)"}
    GUARD -->|No| IDLE["Wait for Manual Trigger\n(Header ? Button)"]
    GUARD -->|Yes| FILTER["Filter Tour Registry\n1. when(ctx) === true\n2. DOM rect > 0x0"]
    IDLE -->|User Clicks ?| FILTER
    FILTER -->|>= 1 Valid Step| DRIVER["driver({ ... }).drive()"]
    FILTER -->|0 Valid Steps| ABORT["Skip Silently"]
    DRIVER -->|Complete / Close / Skip| SAVE["Sync to DB (PATCH /auth/tour-progress)\n& Cache localStorage kms_tour_seen_v1:userId:tourKey"]
    ROUTE["Route Change\n(route.fullPath)"] --> CLEANUP["Destroy Active Driver Instance"]
```

---

## 2. Core Files & TypeScript Contracts

| File | Responsibility |
|---|---|
| `frontend/app/types/tour.ts` | Defines `TourKey`, `TourContext`, and `TourStepDefinition` interfaces. |
| `frontend/app/config/tours.ts` | Central declarative registry of tour steps across all 9 contextual pages + `global` fallback. |
| `frontend/app/composables/useProductTour.ts` | Singleton `driver.js` controller, RBAC + DOM visibility filter, hybrid DB (`PATCH /auth/tour-progress`) + `localStorage` persistence, auto-start watcher, manual replay, and route-change cleanup. |
| `frontend/app/assets/css/main.css` | Imports `driver.js/dist/driver.css` and defines `.kms-driver-popover` Pertamina Corporate theme overrides. |
| `frontend/app/components/layout/Header.vue` | Hosts the `?` (`HelpCircle`) replay button and the `"Reset Semua Panduan"` (`RotateCcw`) action inside the Profile dropdown. |

### `TourKey` & `TourStepDefinition` Contract

```typescript
export type TourKey =
  | 'dashboard'
  | 'projects'
  | 'project-detail'
  | 'application-detail'
  | 'approvals'
  | 'audit'
  | 'functions'
  | 'roles'
  | 'users'
  | 'global'

export interface TourContext {
  user: AuthUser | null
  role: string
  isSuperAdmin: boolean
  hasPermission: (code: string) => boolean
  appUserAccess?: {
    is_pic?: boolean
    is_member?: boolean
    effective_role_in_app?: string
    can_submit_version?: boolean
    can_create_version?: boolean
    can_manage_members?: boolean
    can_edit_sections?: boolean
  } | null
  versionStatus?: string | null
  isVersionEditable?: boolean
}

export type TourInteractivePanel =
  | 'header-search'
  | 'notifications'
  | 'profile'
  | 'ai-chat'

export interface TourStepDefinition {
  element: string
  panelElement?: string
  interactivePanel?: TourInteractivePanel
  title: string | ((ctx: TourContext) => string)
  description: string | ((ctx: TourContext) => string)
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  when?: (ctx: TourContext) => boolean
}
```

---

## 3. RBAC & Contextual Adaptation Rules

1. **Zero Hardcoded Role Locks for Administrative Modules:**
   - Never gate `functions`, `roles`, `users`, `projects`, or `audit` tour steps purely on `role === 'ROLE_SUPER_ADMIN'`.
   - Always evaluate `ctx.isSuperAdmin || ctx.hasPermission('PERMISSION_CODE')` matching `Sidebar.vue` and `middleware/permission.global.ts` (`FUNCTION_VIEW`, `FUNCTION_CREATE`, `ROLE_VIEW`, `ROLE_CREATE`, `USER_VIEW`, `USER_CREATE`, `PROJECT_CREATE`, `APPLICATION_CREATE`, `APPROVAL_VIEW_LOGS`, `APPROVAL_VERIFY_INTEGRITY`).
2. **Contextual PIC vs Member vs View-Only on `/applications/[id]`:**
   - Evaluate `ctx.appUserAccess` (`can_submit_version`, `can_manage_members`, `can_create_version`, `is_pic`) and `ctx.isVersionEditable` (`DRAFT` or `REJECTED`).
   - Use dynamic `title`/`description` functions so PIC/Super Admin read action-oriented guidance while View-Only/Auditor/VP users read inspection/export guidance.
3. **Strict Audit Distinction on `/approvals`:**
   - Explain `mode=my_turn` vs `mode=all_in_review` accurately: `ROLE_SUPER_ADMIN` can monitor all `IN_REVIEW` versions read-only, whereas approval actions (`APPROVED` / `REJECTED`) belong strictly to explicitly assigned chain actors (`PIC -> PIC Project -> Manager -> VP`).
4. **Non-Destructive DOM Visibility Filter & Button-First Interactive Panel Retargeting:**
   - Do **not** auto-switch page tabs or auto-open panels/modals when entering a step.
   - For global floating panels/dropdowns (`header-search`, `notifications`, `profile`, `ai-chat`), keep `element` pointing to the always-mounted trigger button/bar and specify `panelElement` + `interactivePanel`. The tour highlights the button first; if the user clicks it to open the panel while on that step (`allowedElements: [step.element, step.panelElement]`), `useProductTour` watches the shared panel state and calls `driverInstance.moveTo(activeIdx)` + `refresh()` so the SVG backdrop cutout dynamically expands to wrap the opened panel (and shrinks back to the button if closed). Moving to another step or closing the tour closes all open panels.
   - `Header.vue` and `HeaderSearch.vue` click-outside handlers MUST ignore clicks while `document.body.classList.contains('driver-active')` or `.driver-popover` is clicked.
   - Before starting `driver.js`, filter every step with:
     ```typescript
     const el = document.querySelector(step.element) as HTMLElement | null
     if (!el) return false
     const rect = el.getBoundingClientRect()
     return rect.width > 0 && rect.height > 0
     ```
   - This automatically skips RBAC-hidden buttons and collapsed/mobile-hidden elements (e.g., desktop sidebar on narrow viewports).

---

## 4. `data-tour` Anchor Registry

All tour selectors **MUST** use dedicated `data-tour="..."` attributes instead of brittle Tailwind classes or DOM hierarchy selectors.

| Scope | Selector (`data-tour`) | Component / Page |
|---|---|---|
| Global Shell | `sidebar-nav` | `components/layout/Sidebar.vue` |
| Global Shell | `nav-approvals` | `components/layout/Sidebar.vue` |
| Global Shell | `nav-audit` | `components/layout/Sidebar.vue` |
| Global Shell | `nav-admin` | `components/layout/Sidebar.vue` |
| Global Shell | `header-search`, `header-search-dropdown` | `components/search/HeaderSearch.vue` |
| Global Shell | `header-notifications`, `header-notifications-panel` | `components/layout/Header.vue` |
| Global Shell | `header-profile-trigger`, `header-profile-panel` | `components/layout/Header.vue` |
| Global Shell | `header-tour-trigger` | `components/layout/Header.vue` |
| Global Shell | `ai-chatbot-fab`, `ai-chatbot-panel` | `components/chat/ChatbotFloatingButton.vue` & `ChatbotPanel.vue` |
| Dashboard | `dashboard-welcome`, `dashboard-metrics`, `dashboard-activity` | `pages/dashboard.vue` |
| Projects List | `projects-filter`, `projects-create-btn`, `projects-grid` | `pages/projects/index.vue` |
| Project Detail | `project-stakeholders`, `project-create-app-btn`, `project-apps-grid` | `pages/projects/[id].vue` |
| Application Detail | `app-version-panel`, `app-members-btn`, `app-submit-btn`, `app-clone-btn`, `app-soldes-btn`, `app-autodoc-btn`, `app-sections-tabs`, `app-mindmap-btn` | `pages/applications/[id].vue` |
| Approval Inbox | `approvals-mode-tabs`, `approvals-list` | `pages/approvals/index.vue` |
| Audit & Verifikasi | `audit-filter-tabs`, `audit-table` | `pages/approvals/audit.vue` |
| Divisi & Fungsi | `functions-create-btn`, `functions-table` | `pages/functions.vue` |
| Role Management | `roles-create-btn`, `roles-table` | `pages/roles.vue` |
| User Management | `users-create-btn`, `users-filters`, `users-table` | `pages/users.vue` |

---

## 5. Lifecycle, Triggering & Persistence Rules

1. **Hybrid Persistence (`users.completed_tours` DB + `localStorage` Cache)**:
   - **Database (Primary):** Persisted per user in `users.completed_tours` (`Json?`) via `PATCH /api/v1/auth/tour-progress` (`{ action: 'complete', tour_key }` or `{ action: 'reset' }`) and hydrated from `GET /api/v1/auth/me` (`user.completed_tours: string[]`).
   - **Local Cache (`localStorage`):** Format `kms_tour_seen_v1:<userId>:<tourKey>` (value `'1'`), keyed by `user.id` so switching accounts in the same browser keeps onboarding state isolated per user and acts as instant offline/fallback cache.
   - Marked as seen inside `driver.js` `onDestroyed` hook — covers completion (`Selesai`), `X` close, `Escape`, and overlay click.
2. **Auto-Start Timing & Guards (`triggerAutoTour`)**:
   - Only run when `import.meta.client` is true, `user.value?.id` is present, and the `tourKey` is not present in `user.completed_tours` or `localStorage`.
   - Pages **MUST** invoke `triggerAutoTour(tourKey, context)` only after initial data loading settles (`!isLoading` / `app` loaded), followed by `await nextTick()` and a short settle delay (~450ms) so skeletons are never highlighted.
   - Abort auto-start if an overlay/modal (`[role="dialog"]`, `.kms-modal-panel`) is currently open or if the document is already running another tour.
3. **Route-Change Cleanup**:
   - Watch `route.fullPath` (or call `destroyActiveTour()` on navigation) so an active popover/overlay never leaks across pages.
4. **Manual Replay & Reset**:
   - Header `?` button resolves the active `tourKey` from `route.path` (falling back to `'global'` on routes like `/notifications`) and calls `startTour(tourKey, currentContext, { force: true })`.
   - Profile dropdown `"Reset Semua Panduan"` sends `PATCH /api/v1/auth/tour-progress` (`{ action: 'reset' }`), removes all `kms_tour_seen_v1:<userId>:*` keys from `localStorage`, and shows a confirmation toast.

---

## 6. Pertamina Corporate Styling & Copywriting (`DESIGN.md`)

- **Popover Class (`popoverClass: 'kms-driver-popover'`)**:
  - Surface `#FFFFFF`, border `1px solid #E2E8F0`, `border-radius: 16px`, top accent border `3px solid #0066B3`, soft shadow `0 12px 36px rgba(7, 43, 94, 0.14)`.
  - Overlay color: `rgba(7, 43, 94, 0.55)` (`overlayOpacity: 0.55`, `stagePadding: 6`, `stageRadius: 12`).
  - Typography: `Geist` (`var(--font-sans)`), title `#0F172A` `font-weight: 700`, body `#475569`.
  - Buttons: **`border-radius: 10px`** (strictly no pill `rounded-full` buttons); Next/Done button `#0066B3` with white text; Prev button `#FFFFFF` with `1px solid #CBD5E1` and `#334155` text.
  - Labels: `nextBtnText: 'Lanjut'`, `prevBtnText: 'Kembali'`, `doneBtnText: 'Selesai'`, `progressText: '{{current}} dari {{total}}'`.
- **Copywriting**: Lugas, profesional, Bahasa Indonesia korporat, maksimal 1–2 kalimat per langkah (zero AI-slop atau kalimat puitis).

---

## 7. SOP: Adding a New Page or Step

1. Add the `TourKey` union entry in `frontend/app/types/tour.ts` (if introducing a new page).
2. Place `data-tour="<unique-kebab-id>"` on the target element in the `.vue` template.
3. Register the step in `frontend/app/config/tours.ts` with an explicit `when` predicate if permission/role-gated.
4. If it is a new page route, add its route mapping in `resolveTourKeyFromPath()` and wire `triggerAutoTour()` after the page's initial loading state finishes.
5. Update `docs/frontend/flows/13-product-tour-driverjs.md` with the new anchor and step matrix.
