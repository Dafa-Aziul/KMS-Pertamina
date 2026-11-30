---
name: kms-auto-doc-generator
description: >-
  Use this skill when implementing, modifying, or debugging the KMS Auto Document Generator
  integration (SDD & UAT .docx generation + KMS 10-Section & ERD auto-fill), including the Python
  FastAPI sidecar service, Single-LLM-Call Dual Document Generation (SDD + UAT + .drawio.zip),
  Pertamina Corporate Header Logo injection, Section 2 & Section 9 PREMCO metadata pre-check
  (Hard-Gate vs Soft-Warning Quick-Fill), Monorepo/Multi-Repo source code ingestion, pure PREMCO
  .docx rendering vs KMS Section 6 ERD/Architecture diagram gallery, and Smart-Merge/Overwrite
  database synchronization.
---

# KMS Auto Document Generator Integration Runbook (`kms-auto-doc-generator`)

This skill defines the authoritative system architecture, data contracts (`Contract A` & `Contract B`), pre-generation validation gates, sidecar communication protocol, and parallel persistence rules for the **KMS Auto Document Generator (SDD & UAT)**.

---

## 1. High-Level Architecture (Sidecar Dual-Output Pipeline)

The KMS Auto Document Generator connects the **KMS Backend (Node.js/Express + Prisma MySQL)** and **KMS Frontend (Vue 3 / Nuxt 3)** with the standalone **Auto-Doc Sidecar Service (Python FastAPI + Tree-sitter + PlantUML + Pandoc)** located at `d:\Magang\Document_Generated\auto-document-generator` (default URL: `http://127.0.0.1:8000`).

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ 1. KMS FRONTEND (Vue 3 / Nuxt 3 — pages/applications/[id].vue)               │
│ • Pre-Generation Check Modal:                                                │
│   - HARD-GATE: 4 Approval Assignees (PIC, Team Leader, Manager, VP)          │
│                + at least 1 Developer in Section 9 (Team)                    │
│   - SOFT-WARNING: Section 2 PREMCO fields (Demographics, RFC, How to Access, │
│                   Security) + Analyst & UI/UX roles (Quick-Fill or Skip)     │
│ • Repository Mode Toggle:                                                    │
│   - Monorepo (1 Repo + optional subfolder filter)                            │
│   - Multi-Repo (Backend / API, Frontend Web, Mobile App, Microservice, etc.) │
│   - 2-Way Auto-Sync with Section 3 (`application_links` type `REPOSITORY`)   │
│ • Output Mode: `BOTH` (SDD & UAT in 1 LLM Call), `SDD`, or `UAT`             │
│ • DB Sync Mode: `SMART_MERGE` (default) or `OVERWRITE`                       │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ POST /applications/:appId/versions/:versionId/documents/auto-generate
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ 2. KMS BACKEND ORCHESTRATOR (`AutoDocService` & `AutoDocHelper`)             │
│ • Enforces Golden Rule #1: Version MUST be `DRAFT` or `REJECTED`             │
│ • Enforces Hard-Gate check (4 Approval Tiers + >=1 Developer)                │
│ • Builds `DocumentMetadata` from MySQL (Project Leaders, App PIC, Section 2, │
│   Section 8 History, Section 9 Team)                                         │
│ • Loads official Pertamina Logo (`LogoPertaminaBlue.png`) as `logo_base64`   │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ POST http://127.0.0.1:8000/documents/generate
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ 3. PYTHON SIDECAR (`auto-document-generator` — Port 8000)                    │
│ • Stage 1 (Ingestion & Tree-Sitter Parser — $0 / 0 LLM Tokens):              │
│   - Fetches GitHub tarballs or extracts uploaded ZIP archives                │
│   - Applies `subfolders` filter (for Monorepo) and `narrow_to_product()`     │
│   - Extracts AST endpoints, classes, functions, UI components, and DB schema │
│     files (`.prisma`, `.sql`, ORM models) ──► `Contract A`                   │
│ • Stage 2 (Single LLM Synthesis — Dual Provider: Gemini API or Claude):      │
│   - 1x LLM Call generates `Contract B` (`DocumentContent.json`) containing   │
│     both deep SDD sections/diagrams AND exhaustive `uat_test_cases` +        │
│     `erd_diagram` PlantUML script                                            │
│ • Stage 3 (Local 300 DPI Diagram Renderer & Pandoc .docx Compiler):          │
│   - Renders PlantUML & draw.io-style Activity Diagrams to 300 DPI PNGs       │
│   - Compiles PURE PREMCO `SDD.docx` (no ERD injected into SDD .docx)         │
│   - Compiles PREMCO `UAT.docx` (grouped per module, landscape test tables)   │
│   - Bundles editable `.drawio` files into `activity_diagrams.zip`            │
│   - Persists `.docx` paths + `Contract B` + base64 PNGs in SQLite `job_store`│
└──────────────────┬───────────────────────────────────────┬───────────────────┘
                   │ (Parallel Path A: Formal Documents)   │ (Parallel Path B: DB Auto-Fill)
                   ▼                                       ▼
┌────────────────────────────────────────┐ ┌───────────────────────────────────┐
│ 4A. SECTION 10 AUTO-ATTACH (SHA-256)   │ │ 4B. MYSQL SECTIONS 1–7 AUTO-FILL  │
│ • Downloads SDD.docx, UAT.docx, and    │ │ • Zero extra LLM tokens ($0)      │
│   optional .drawio.zip from Sidecar    │ │ • Atomic `prisma.$transaction`:   │
│ • Saves to `/storage/private/          │ │   - Sec 1: `application_about`    │
│   applications/{appId}/versions/       │ │   - Sec 3: `application_links`    │
│   {versionId}/documents/`              │ │   - Sec 4: `application_roles` +  │
│ • Computes streaming SHA-256 `file_hash`│ │     Use Case Diagram PNG          │
│ • Inserts into `application_documents` │ │   - Sec 5: `application_features` │
│   (Categories: `FSD`, `UAT`, `OTHER`)  │ │     + Role Access + Activity PNGs │
│                                        │ │   - Sec 6: `architecture_layers`  │
│                                        │ │     + Arch & ERD PNGs Gallery     │
│                                        │ │   - Sec 7: `technology_stack`     │
└────────────────────────────────────────┘ └───────────────────────────────────┘
```

---

## 2. The 7 Golden Rules of Auto-Doc Integration

### Rule 1: Pure PREMCO `.docx` vs KMS Section 6 ERD Gallery Separation
- **`.docx` SolDes (SDD) PREMCO Purity**: The official PREMCO Solution Design Document template (`sdd_premco_template.md`) **MUST NOT** be altered to include an ERD chapter. Its 20 Table-of-Contents entries, figure numbering (`Gambar 1 Arsitektur Sistem`, `Gambar 2 Flow Proses Bisnis`, `Gambar 3 Use Case Diagram`, `Gambar 4..N Activity Diagram`), and table numbering must remain 100% faithful to the Pertamina PREMCO benchmark.
- **KMS Section 6 (`Architecture`) Diagram & ERD Gallery**: The `erd_diagram` (Entity Relationship Diagram / Database Schema) and `system_architecture` / `component_integration` PNGs generated by the Python Sidecar are persisted into the KMS database table **`application_architecture_diagrams`** under `/storage/public/applications/{appId}/versions/{versionId}/architecture-diagrams/` and displayed in the **Tab 6: Architecture** visual gallery.

### Rule 2: Official Pertamina Header Logo Injection
- All generated `.docx` documents (`SDD` and `UAT`) **MUST** use the official Pertamina corporate logo (`d:\Magang\KMS\frontend\public\images\LogoPertaminaBlue.png`) passed via `logo_base64` from KMS Backend—never the individual application's square icon (`applications.image_url`).

### Rule 3: Single-LLM-Call Dual Document Generation (`document_type = "BOTH"`)
- When a user requests both SDD and UAT (`document_type: "BOTH"`), the Python Sidecar **MUST** execute `LLMService.generate_document_content()` **only ONCE** with `target_doc_type="BOTH"`.
- The `BOTH` prompt instructs the LLM to produce full-depth SDD diagrams/use-cases **and** exhaustive per-module `uat_test_cases` in a single `Contract B` payload, cutting LLM token cost and latency by 50%.
- Both `SDD.docx` and `UAT.docx` are compiled from that single `Contract B` dictionary, and the same `Contract B` is consumed by KMS Backend for database auto-fill (`0` additional LLM tokens).

### Rule 4: Pre-Generation Validation Gates (`Hard-Gate` vs `Soft-Warning`)
1. **Hard-Gate (Mandatory Blocking Prerequisites)**:
   - The target version status **MUST** be `DRAFT` or `REJECTED`.
   - The 4 structural approval chain leaders **MUST** be assigned:
     - Application PIC (`applications.pic_id`)
     - Project Team Leader / Lead Coordinator (`projects.team_leader_id`)
     - Project Manager / Business Process Owner (`projects.manager_id`)
     - Project VP / Application Requestor (`projects.vp_id`)
   - At least **1 `Developer`** entry must exist in Section 9 (`application_team_developers`) or be synced from `user_applications`.
2. **Soft-Warning (Recommended with In-Modal Quick-Fill or Skip)**:
   - Additional PREMCO cover team roles in Section 9: `IT Solution Analyst` and `Design UI/UX`.
   - Section 2 (`application_information`) PREMCO fields:
     - **Identity & Codification**: `solution_design_no`, `rfc_number`, `work_order_number`, `document_classification`, `dev_system_type` (`ERP` | `NON ERP`), `business_relationship_no`, `business_it_solution_no`, `value_chain`, `application_landscape`.
     - **Demographics**: `business_requestor`, `business_user`, `total_users`, `value_rp`, `coverage_area`, `developer`.
     - **How to Access**: `access_internal` (`YES` | `NO`), `access_internal_remark`, `access_published_internet` (`YES` | `NO`), `access_published_internet_remark`.
     - **Application Security Checklist**: `security_penetration_test`, `security_secure_coding`, `security_reverse_proxy`.
   - If any Soft-Warning field is empty, the Frontend Modal displays an inline **Quick-Fill Form** that saves directly to Section 2 & Section 9 in MySQL, alongside a **"Lewati & Gunakan Placeholder `*(diisi manual)*`"** option.

### Rule 5: Monorepo vs Multi-Repository Handling & 2-Way Section 3 Sync
- **Monorepo Mode**: Accepts 1 GitHub repository URL (or 1 ZIP file) with an optional `subfolders: string[]` filter (e.g., `["backend", "frontend"]`) to scope ingestion within large monorepos.
- **Multi-Repository Mode**: Accepts multiple repositories tagged by architectural role (`repo_tag`: `Backend / API`, `Frontend Web`, `Mobile App`, `Microservice / Worker`, `Fullstack / Monorepo`, `Lainnya`).
- **2-Way Sync with Section 3 (`application_links`)**:
  - Existing links with `link_type === 'REPOSITORY'` in Section 3 automatically pre-populate the generator modal.
  - Upon job completion, all repository URLs used in the generation job are upserted into `application_links` (`link_type = 'REPOSITORY'`).

### Rule 6: Standardized Section 9 (`application_team_developers`) Roles
- To map deterministically onto the PREMCO SDD Cover Table (`Entitas | Jabatan | Nama`), Section 9 supports the 7 standard PREMCO roles:
  1. `Application Requestor` (defaults to `project.vp.name` if not overridden in Section 9)
  2. `Business Process Owner` (defaults to `project.manager.name` if not overridden in Section 9)
  3. `PIC` (defaults to `app.pic.name`)
  4. `Lead Coordinator` (defaults to `project.team_leader.name`)
  5. `IT Solution Analyst`
  6. `Developer` (multiple members joined by comma in the cover table)
  7. `Design UI/UX`

### Rule 7: Idempotent Finalization & `SMART_MERGE` vs `OVERWRITE`
- Polling `GET /applications/:appId/versions/:versionId/documents/auto-generate/:jobId` must be strictly idempotent: once a `jobId` has been finalized into MySQL and `/storage/`, subsequent polls return the finalized summary without duplicating documents or database rows.
- **`SMART_MERGE` (Default)**:
  - Preserves existing user-authored rows in Sections 1, 3, 4, 5, 6, 7.
  - Fills empty fields in `application_about` and inserts only new `roles`, `features`, `flows`, `architecture_layers`, `architecture_diagrams`, and `technology_stack` items (deduplicated case-insensitively by name/title).
- **`OVERWRITE`**:
  - Replaces `application_about`, `application_roles`, `application_features` (and their auto-generated flows), `application_architecture_layers`, and `application_technology_stack` with the latest `Contract B` output inside `prisma.$transaction`.

---

## 3. Contract B -> KMS Database Mapping Matrix

| Contract B / Sidecar Output Field | Target KMS Table (Section) | Mapping Behavior |
|---|---|---|
| `SDD.docx` (Binary File) | `application_documents` (Sec 10) | Saved to `/storage/private/.../documents/`, category `FSD`, streaming SHA-256 `file_hash`. |
| `UAT.docx` (Binary File) | `application_documents` (Sec 10) | Saved to `/storage/private/.../documents/`, category `UAT`, streaming SHA-256 `file_hash`. |
| `activity_diagrams.zip` (`.drawio`) | `application_documents` (Sec 10) | Optional (`include_drawio_bundle`), category `ARCHITECTURE`, streaming SHA-256 `file_hash`. |
| `app_description`, `business_flow_description`, `user_roles` | `application_about` (Sec 1) | `overview` = `app_description`; `objective` = `business_flow_description`; `target_user` = formatted list of `user_roles`. |
| `repositories[].repo_url` & `repo_tag` | `application_links` (Sec 3) | `link_type` = `'REPOSITORY'`, `label` = `'Repository ' + repo_tag`, `url` = `repo_url`. |
| `user_roles[]` | `application_roles` (Sec 4) | `role_name`, `description`, `access_level` inferred from role name/description. |
| `diagrams.use_case_diagram` (PNG) | `application_role_attachments` (Sec 4) | Saved to `/storage/public/.../role-usecases/`, title `'Use Case Diagram (Auto-Generated)'`, with SHA-256 `file_hash`. |
| `feature_requirements[]` + `use_cases[]` | `application_features` & `role_feature_access` (Sec 5) | Creates features, enriches descriptions with matching `acceptance_criteria`, and links actors to `application_roles` via `role_feature_access`. |
| `diagrams.activity_diagrams[]` & `business_process_flow` (PNGs) | `feature_flows` (Sec 5) | Saved to `/storage/public/.../flows/`, `flow_type = 'FLOWCHART'`, attached to matching feature (or primary feature). |
| `diagrams.system_architecture`, `erd_diagram`, `component_integration` (PNGs) | `application_architecture_diagrams` (Sec 6) | Saved to `/storage/public/.../architecture-diagrams/` with `diagram_type` (`SYSTEM_ARCHITECTURE`, `ERD`, `COMPONENT_INTEGRATION`) and SHA-256 `file_hash`. |
| `system_requirements[]` & `repositories[]` | `application_architecture_layers` (Sec 6) | Derives ordered architecture layers (`Presentation / UI`, `Application / Backend`, `Database & Storage`, `External Integration`). |
| `system_requirements[]` | `application_technology_stack` (Sec 7) | Maps categories (`Programming Language`, `Web Framework`, `Database`, `External Service`, `Runtime`) to KMS enum (`FRONTEND`, `BACKEND`, `DATABASE`, `DEVOPS`, `INFRASTRUCTURE`). |

---

## 4. Bidirectional SolDes Import & 10-Section Export Architecture

To close the full documentation loop without duplicating PREMCO templates or touching existing Source-Code-to-Doc pipelines, KMS adds two modular domain services backed by dedicated Sidecar modules:

1. **Flow 1 — Upload SolDes (`.docx` / `.pdf`) → Preview & Selective Apply (`SoldesImportService`)**:
   - KMS Backend stages the uploaded file on disk under `/storage/private/_tmp/soldes/` (25 MB limit, auto-cleaned on apply or 1-hour TTL) and forwards it to Sidecar `POST /documents/parse-soldes`.
   - Sidecar separates **$0 deterministic extraction** (`soldes_extractor_service.py`: sequential `.docx`/`.pdf` text/table/image extractor + noise/logo filter + scanned-PDF detection), **persistent SQLite staging** (`soldes_job_store.py`), and **structured AI mapping** (`soldes_llm_service.py` with native Multimodal PDF fallback for scanned PDFs) under `routes_soldes.py` & `schemas_soldes.py`.
   - Frontend `SoldesImportModal.vue` displays a 10-Section preview checklist + thumbnail Visual Asset Mapper before calling `POST /soldes/apply` (`SoldesImportHelper.applySoldesToDatabase`), committing selected sections atomically in `prisma.$transaction` and attaching the original SolDes file to Section 10 (`FSD`, SHA-256).

2. **Flow 2 — 10 Sections KMS → Generate SDD & UAT `.docx` (`KmsDocExportService`)**:
   - Enforces a **Strict 9-Section Hard-Gate** (Sections 1–9 + 4 Approval Assignees) in `KmsDocExportHelper.validateStrictNineSectionsAndBuildSnapshot`.
   - Sidecar separates **asset materialization & 0-LLM mapping** (`kms_asset_service.py`) from **ground-truth AI enrichment** (`kms_llm_service.py`) and compiles pure PREMCO `.docx` via `compiler_service.py` (prioritizing existing KMS images including `feature_screens` into `## 3. Mockup Website` & `## 4. Mockup Aplikasi`).
   - Supports **Section 10 attachment + optional missing-diagram sync** on `DRAFT`/`REJECTED` versions, and **Read-Only Direct Download Export** on `IN_REVIEW`/`PUBLISHED` versions (`zero` DB mutations).
