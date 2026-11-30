import { env } from '@/config/env';

const appVersionParams = [
  { name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
  { name: 'versionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
];

const paginationQueryParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
  { name: 'search', in: 'query', schema: { type: 'string' } }
];

function okResponse(description: string, dataSchema: Record<string, any>, includeMeta = false) {
  return {
    description,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: description },
            data: dataSchema,
            ...(includeMeta ? { meta: { $ref: '#/components/schemas/PaginationMeta' } } : {})
          }
        }
      }
    }
  };
}

function refSchema(name: string) {
  return { $ref: `#/components/schemas/${name}` };
}

function arrayOfRef(name: string) {
  return { type: 'array', items: { $ref: `#/components/schemas/${name}` } };
}

const commonErrorResponses = {
  400: {
    description: 'Permintaan tidak valid (Bad Request).',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiResponseError' } } }
  },
  401: {
    description: 'Belum terautentikasi atau sesi login kedaluwarsa.',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiResponseError' } } }
  },
  403: {
    description: 'Akses ditolak (RBAC Permission / Resource Scope Guard).',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiResponseError' } } }
  },
  404: {
    description: 'Data yang diminta tidak ditemukan.',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiResponseError' } } }
  },
  422: {
    description: 'Validasi input gagal atau versi terkunci (IMMUTABLE_VERSION).',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ValidationErrorResponse' } } }
  },
  429: {
    description: 'Batas rate limit terlampaui (RateLimit-* headers disertakan).',
    content: { 'application/json': { schema: { $ref: '#/components/schemas/RateLimitErrorResponse' } } }
  }
};

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Enterprise Knowledge Management System (KMS) API',
    version: '2.0.0-PROD',
    description:
      'Dokumentasi Interaktif Backend API Knowledge Management System (KMS).\n\n' +
      '### Cara Menggunakan "Try it out" di Browser:\n' +
      '1. Buka bagian **1. Authentication** di bawah, jalankan **`POST /auth/login`** dengan akun Super Admin (`admin@kms.local` / `AdminPassword123!`).\n' +
      '2. Browser Anda akan otomatis menyimpan **HttpOnly Cookie (`kms_token`)**.\n' +
      '3. Sekarang Anda dapat langsung menekan **"Try it out" -> "Execute"** pada seluruh endpoint lainnya.\n\n' +
      '### Kebijakan Rate Limiting (Per-Domain & Berbasis User):\n' +
      '- **Login (`POST /auth/login`)**: 10 percobaan gagal / 15 menit (`IP + email`) + safety-net 50 req / 15 menit (`IP`).\n' +
      '- **Ubah Password (`PATCH /auth/change-password`)**: 5 req / 15 menit per `userId`.\n' +
      '- **AI Chat (`POST /ai/chat`) & Reindex (`POST /ai/reindex*`)**: 15 req / 1 menit & 5 req / 15 menit per `userId`.\n' +
      '- **Upload & Transaksi Berat (Multer, `addVersion`, `submit`, `approval action`)**: 30 req / 5 menit per `userId`.\n' +
      '- **Search, Mindmap, Dashboard, & Verify**: 60 req / 1 menit per `userId`.\n' +
      '- **CRUD Write / Read Standar**: 120 req / 1 menit (Write) & 300 req / 1 menit (Read) per `userId`.\n' +
      '- **Exempt**: `/storage/public/*`, `/api-docs*`, SSE `GET /notifications/stream`, dan `GET /`.',
    contact: {
      name: 'Enterprise Architecture & KMS Team'
    }
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}/api/v1`,
      description: 'Local Development Server (/api/v1 Prefix)'
    },
    {
      url: `http://localhost:${env.PORT}`,
      description: 'Local Development Server (Root Mount)'
    }
  ],
  tags: [
    { name: '0. System & Health', description: 'Status Layanan & Informasi Overview Endpoint API' },
    { name: '1. Authentication', description: 'Login HttpOnly Cookie, Logout, & Session Sinkronisasi RBAC (/auth/me)' },
    { name: '2. Dashboard & Search', description: 'Executive Summary Dashboard, Real-Time SSE Notifications, & Global Omnibox Search' },
    { name: '3. Functions (Divisi)', description: 'Manajemen Master Divisi / Fungsi Organisasi' },
    { name: '4. Projects', description: 'Manajemen Proyek, Kepemimpinan (VP, Manager, Team Leader), & Anggota Proyek' },
    { name: '5. Applications', description: 'Manajemen Entitas Aplikasi, Logo, PIC Lead Developer, & Tim Aplikasi' },
    { name: '6. Versions & Deep-Clone', description: 'Siklus Versi Aplikasi (Draft -> In Review -> Published), Deep-Cloning, & Virtual Mindmap' },
    { name: '7. 10 Documentation Sections', description: 'Bulk Read & Granular POST/PUT/DELETE untuk 10 Seksi Dokumentasi + Streaming SHA-256 Document Upload' },
    { name: '8. Multi-Tier Approvals', description: 'Kotak Masuk Antrean Review, Sequential Approval (PIC -> TL -> MGR -> VP), & Verifikasi Kriptografi' },
    { name: '9. Users & Assignments', description: 'Manajemen Pengguna, Dropdown Kandidat (/users/options), & Sinkronisasi Penugasan' },
    { name: '10. Dynamic Roles & PBAC', description: 'Manajemen Role Dinamis & In-Memory 0ms Permission Matrix' },
    { name: '11. AI Knowledge Assistant (RAG)', description: 'Hybrid RAG Chatbot (10 Section + PDF/DOCX), Strict RBAC Vector Filtering, & SSE Streaming' }
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'kms_token',
        description: 'HttpOnly JWT Cookie otomatis dikirim oleh browser setelah login di POST /auth/login'
      },
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Opsional: Authorization Bearer Token'
      }
    },
    schemas: {
      // Common Envelopes & Errors
      PaginationMeta: {
        type: 'object',
        properties: {
          total_items: { type: 'integer', example: 25 },
          current_page: { type: 'integer', example: 1 },
          per_page: { type: 'integer', example: 10 },
          total_pages: { type: 'integer', example: 3 },
          has_next_page: { type: 'boolean', example: true },
          has_prev_page: { type: 'boolean', example: false }
        }
      },
      ApiResponseError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Akses ditolak. Anda tidak memiliki izin untuk melakukan aksi ini.' },
          error: { type: 'string', example: 'FORBIDDEN' }
        }
      },
      ValidationErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: {
            type: 'string',
            example: 'Validasi gagal — project_name: Nama proyek minimal harus 3 karakter.'
          },
          error: { type: 'string', example: 'VALIDATION_ERROR' },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'project_name' },
                message: { type: 'string', example: 'Nama proyek minimal harus 3 karakter.' }
              }
            }
          }
        }
      },
      RateLimitErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: {
            type: 'string',
            example: 'Terlalu banyak permintaan. Silakan tunggu sebentar sebelum mencoba lagi.'
          },
          error: { type: 'string', example: 'RATE_LIMIT_EXCEEDED' }
        }
      },
      HealthStatusDto: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'ACTIVE' },
          env: { type: 'string', example: 'development' }
        }
      },

      // 1. Authentication Schemas
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@kms.local' },
          password: { type: 'string', example: 'AdminPassword123!' }
        }
      },
      AuthUserDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'System Administrator' },
          email: { type: 'string', format: 'email', example: 'admin@kms.local' },
          role: { type: 'string', example: 'ROLE_SUPER_ADMIN' },
          role_name: { type: 'string', example: 'Super Administrator' },
          division: { type: 'string', example: 'IT Digital Development' },
          job_title: { type: 'string', nullable: true, example: 'Enterprise Architecture Lead' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
          is_active: { type: 'boolean', example: true }
        }
      },
      AuthResponseDto: {
        type: 'object',
        properties: {
          user: { $ref: '#/components/schemas/AuthUserDto' },
          permissions: {
            type: 'array',
            items: { type: 'string' },
            example: ['PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW']
          }
        }
      },

      // 2. Dashboard, Search & Notifications Schemas
      DashboardSummaryDto: {
        type: 'object',
        properties: {
          counts: {
            type: 'object',
            properties: {
              total_functions: { type: 'integer', example: 4 },
              total_projects: { type: 'integer', example: 12 },
              total_applications: { type: 'integer', example: 28 },
              published_applications: { type: 'integer', example: 20 },
              total_documents: { type: 'integer', example: 85 },
              my_pending_approvals_count: { type: 'integer', example: 3 },
              unread_notifications_count: { type: 'integer', example: 5 }
            }
          },
          distributions: {
            type: 'object',
            properties: {
              applications_by_development_status: {
                type: 'object',
                additionalProperties: { type: 'integer' },
                example: { DEVELOPMENT: 8, PRODUCTION: 18, MAINTENANCE: 2, DEPRECATED: 0 }
              },
              applications_by_approval_tier_target: {
                type: 'object',
                additionalProperties: { type: 'integer' },
                example: { PIC: 2, TEAM_LEADER: 6, MANAGER: 10, VP: 10 }
              },
              applications_by_type: {
                type: 'object',
                additionalProperties: { type: 'integer' },
                example: { WEB_APPLICATION: 16, MOBILE_APPLICATION: 6, BACKEND_SERVICE: 6 }
              },
              versions_by_status: {
                type: 'object',
                additionalProperties: { type: 'integer' },
                example: { DRAFT: 5, IN_REVIEW: 3, PUBLISHED: 20, REJECTED: 1 }
              }
            }
          },
          recent_activities: {
            type: 'object',
            properties: {
              recent_applications: { type: 'array', items: { type: 'object' } },
              recent_approvals: { type: 'array', items: { type: 'object' } }
            }
          }
        }
      },
      GlobalSearchResultDto: {
        type: 'object',
        properties: {
          query: { type: 'string', example: 'KMS' },
          limit_per_category: { type: 'integer', example: 5 },
          total_matches: { type: 'integer', example: 4 },
          results: {
            type: 'object',
            properties: {
              applications: { type: 'array', items: { type: 'object' } },
              projects: { type: 'array', items: { type: 'object' } },
              features: { type: 'array', items: { type: 'object' } },
              documents: { type: 'array', items: { type: 'object' } }
            }
          }
        }
      },
      NotificationItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          user_id: { type: 'string', format: 'uuid' },
          type: { type: 'string', example: 'APPROVAL_REQUIRED' },
          title: { type: 'string', example: 'Menunggu Persetujuan Tier TEAM_LEADER: KMS Core API v1.0.0' },
          message: { type: 'string', example: 'PIC mengajukan Versi 1.0.0 aplikasi KMS Core API ke tahap peninjauan.' },
          reference_type: { type: 'string', enum: ['PROJECT', 'APPLICATION', 'VERSION'], nullable: true, example: 'VERSION' },
          reference_id: { type: 'string', format: 'uuid', nullable: true },
          project_id: { type: 'string', format: 'uuid', nullable: true, description: 'Parent project UUID for Frontend routing' },
          application_id: { type: 'string', format: 'uuid', nullable: true, description: 'Parent application UUID for Frontend routing' },
          version_id: { type: 'string', format: 'uuid', nullable: true, description: 'Target version UUID for Frontend routing' },
          is_read: { type: 'boolean', example: false },
          read_at: { type: 'string', format: 'date-time', nullable: true },
          actor: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string', example: 'Budi Santoso' },
              job_title: { type: 'string', nullable: true, example: 'Lead Developer' }
            }
          },
          created_at: { type: 'string', format: 'date-time' }
        }
      },
      NotificationListResponseDto: {
        type: 'object',
        properties: {
          unread_count: { type: 'integer', example: 3 },
          items: { type: 'array', items: { $ref: '#/components/schemas/NotificationItemDto' } },
          meta: { $ref: '#/components/schemas/PaginationMeta' }
        }
      },
      NotificationMarkReadResponseDto: {
        type: 'object',
        properties: {
          unread_count: { type: 'integer', example: 2 },
          notification: { $ref: '#/components/schemas/NotificationItemDto' }
        }
      },
      NotificationMarkAllReadResponseDto: {
        type: 'object',
        properties: {
          marked_count: { type: 'integer', example: 5 },
          unread_count: { type: 'integer', example: 0 }
        }
      },

      // 3. Functions (Divisi) Schemas
      CreateFunctionRequest: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 3, maxLength: 100, example: 'IT Enterprise Architecture' },
          description: { type: 'string', maxLength: 500, nullable: true, example: 'Divisi tata kelola arsitektur sistem' }
        }
      },
      UpdateFunctionRequest: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 3, maxLength: 100, example: 'IT Digital & Enterprise Architecture' },
          description: { type: 'string', maxLength: 500, nullable: true, example: 'Deskripsi divisi terbaru' }
        }
      },
      FunctionItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'IT Digital Development' },
          description: { type: 'string', nullable: true, example: 'Divisi Rekayasa Perangkat Lunak' },
          projects_count: { type: 'integer', example: 5 },
          users_count: { type: 'integer', example: 18 },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },

      // 4. Projects Schemas
      CreateProjectRequest: {
        type: 'object',
        required: ['project_name', 'function_id'],
        properties: {
          project_name: { type: 'string', minLength: 3, maxLength: 150, example: 'Transformasi Core ERP 2026' },
          function_id: { type: 'string', format: 'uuid' },
          team_leader_id: { type: 'string', format: 'uuid', nullable: true },
          manager_id: { type: 'string', format: 'uuid', nullable: true },
          vp_id: { type: 'string', format: 'uuid', nullable: true },
          description: { type: 'string', nullable: true, example: 'Proyek modernisasi sistem ERP terpadu' },
          image: { type: 'string', format: 'binary', description: 'Opsional: File gambar sampul proyek langsung saat create (JPEG, PNG, WEBP, SVG maks 10MB)' }
        }
      },
      UpdateProjectRequest: {
        type: 'object',
        properties: {
          project_name: { type: 'string', minLength: 3, maxLength: 150, example: 'Transformasi Core ERP 2026 Phase 2' },
          function_id: { type: 'string', format: 'uuid' },
          team_leader_id: { type: 'string', format: 'uuid', nullable: true },
          manager_id: { type: 'string', format: 'uuid', nullable: true },
          vp_id: { type: 'string', format: 'uuid', nullable: true },
          description: { type: 'string', nullable: true },
          image: { type: 'string', format: 'binary', description: 'Opsional: File gambar sampul proyek baru saat edit (JPEG, PNG, WEBP, SVG maks 10MB)' }
        }
      },
      AssignUsersRequest: {
        type: 'object',
        required: ['user_ids'],
        properties: {
          user_ids: {
            type: 'array',
            minItems: 1,
            items: { type: 'string', format: 'uuid' }
          }
        }
      },
      UserSummaryDto: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'budi@kms.local' }
        }
      },
      ProjectItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          project_name: { type: 'string', example: 'Transformasi Core ERP 2026' },
          function_id: { type: 'string', format: 'uuid' },
          division: { type: 'string', example: 'IT Digital Development' },
          description: { type: 'string', nullable: true },
          image_url: { type: 'string', nullable: true, example: '/storage/public/projects/uuid/images/banner.png' },
          team_leader: { $ref: '#/components/schemas/UserSummaryDto' },
          manager: { $ref: '#/components/schemas/UserSummaryDto' },
          vp: { $ref: '#/components/schemas/UserSummaryDto' },
          applications_count: { type: 'integer', example: 3 },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      ProjectDetailDto: {
        allOf: [
          { $ref: '#/components/schemas/ProjectItemDto' },
          {
            type: 'object',
            properties: {
              applications: { type: 'array', items: { type: 'object' } }
            }
          }
        ]
      },

      // 5. Applications Schemas
      CreateApplicationRequest: {
        type: 'object',
        required: ['project_id', 'application_name', 'application_type', 'pic_id'],
        properties: {
          project_id: { type: 'string', format: 'uuid' },
          application_name: { type: 'string', minLength: 3, maxLength: 150, example: 'KMS Enterprise Portal' },
          application_type: {
            type: 'string',
            enum: ['WEB_APPLICATION', 'MOBILE_APPLICATION', 'BACKEND_SERVICE', 'INTEGRATION_SYSTEM'],
            example: 'WEB_APPLICATION'
          },
          pic_id: { type: 'string', format: 'uuid' },
          approval_tier_target: {
            type: 'string',
            enum: ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP'],
            default: 'TEAM_LEADER',
            example: 'VP'
          },
          development_status: {
            type: 'string',
            enum: ['DEVELOPMENT', 'PRODUCTION', 'MAINTENANCE', 'DEPRECATED'],
            default: 'DEVELOPMENT'
          },
          description: { type: 'string', nullable: true, example: 'Portal manajemen dokumentasi arsitektur' }
        }
      },
      CreateApplicationMultipartRequest: {
        allOf: [
          { $ref: '#/components/schemas/CreateApplicationRequest' },
          {
            type: 'object',
            properties: {
              icon: { type: 'string', format: 'binary', description: 'Opsional: file ikon/logo aplikasi' }
            }
          }
        ]
      },
      UpdateApplicationRequest: {
        type: 'object',
        properties: {
          application_name: { type: 'string', minLength: 3, maxLength: 150 },
          application_type: {
            type: 'string',
            enum: ['WEB_APPLICATION', 'MOBILE_APPLICATION', 'BACKEND_SERVICE', 'INTEGRATION_SYSTEM']
          },
          pic_id: { type: 'string', format: 'uuid' },
          approval_tier_target: { type: 'string', enum: ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP'] },
          development_status: { type: 'string', enum: ['DEVELOPMENT', 'PRODUCTION', 'MAINTENANCE', 'DEPRECATED'] },
          description: { type: 'string', nullable: true },
          icon: { type: 'string', format: 'binary', description: 'Opsional: File ikon/logo aplikasi baru saat edit (JPEG, PNG, WEBP, SVG maks 10MB)' }
        }
      },
      ApplicationItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          project_id: { type: 'string', format: 'uuid' },
          project_name: { type: 'string', example: 'Transformasi Core ERP 2026' },
          division: { type: 'string', example: 'IT Digital Development' },
          application_name: { type: 'string', example: 'KMS Enterprise Portal' },
          application_type: { type: 'string', example: 'WEB_APPLICATION' },
          pic: { $ref: '#/components/schemas/UserSummaryDto' },
          approval_tier_target: { type: 'string', example: 'VP' },
          development_status: { type: 'string', example: 'PRODUCTION' },
          description: { type: 'string', nullable: true },
          image_url: { type: 'string', nullable: true, example: '/storage/public/applications/uuid/icon/logo.png' },
          active_version: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              version_number: { type: 'string', example: '1.0.0' },
              status: { type: 'string', example: 'PUBLISHED' },
              created_at: { type: 'string', format: 'date-time' }
            }
          },
          user_access: {
            type: 'object',
            description: 'Konteks akses & kapabilitas dinamis pengguna yang sedang login terhadap aplikasi ini (Contextual PIC vs Member)',
            properties: {
              is_pic: { type: 'boolean', example: true },
              is_team_leader: { type: 'boolean', example: false },
              is_member: { type: 'boolean', example: true },
              effective_role_in_app: {
                type: 'string',
                enum: ['SUPER_ADMIN', 'VP', 'MANAGER', 'TEAM_LEADER', 'PIC', 'MEMBER', 'VIEWER'],
                example: 'PIC'
              },
              can_update_application: { type: 'boolean', example: true },
              can_manage_members: { type: 'boolean', example: true },
              can_create_version: { type: 'boolean', example: true },
              can_delete_version: { type: 'boolean', example: true },
              can_submit_version: { type: 'boolean', example: true },
              can_edit_sections: { type: 'boolean', example: true }
            }
          },
          members_count: { type: 'integer', example: 4 },
          versions_count: { type: 'integer', example: 2 },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },

      // 6. Versions, Deep-Clone & Mindmap Schemas
      AddVersionRequest: {
        type: 'object',
        required: ['version_number', 'change_note'],
        properties: {
          version_number: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$', example: '1.1.0' },
          change_note: { type: 'string', minLength: 5, example: 'Penambahan modul integrasi pembayaran QRIS' }
        }
      },
      SubmitVersionRequest: {
        type: 'object',
        properties: {
          comments: { type: 'string', example: 'Pengajuan versi siap ditinjau oleh Team Leader.' }
        }
      },
      VersionItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          application_id: { type: 'string', format: 'uuid' },
          version_number: { type: 'string', example: '1.0.0' },
          status: { type: 'string', enum: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'REJECTED'], example: 'DRAFT' },
          is_active: { type: 'boolean', example: false },
          change_note: { type: 'string', nullable: true, example: 'Inisialisasi versi perdana dokumentasi sistem.' },
          created_by: { $ref: '#/components/schemas/UserSummaryDto' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      MindmapResponseDto: {
        type: 'object',
        properties: {
          root: {
            type: 'object',
            properties: {
              application_id: { type: 'string', format: 'uuid' },
              application_name: { type: 'string', example: 'KMS Enterprise Portal' },
              application_type: { type: 'string', example: 'WEB_APPLICATION' },
              development_status: { type: 'string', example: 'PRODUCTION' },
              image_url: { type: 'string', nullable: true },
              project_id: { type: 'string', format: 'uuid' },
              project_name: { type: 'string' },
              division: { type: 'string' },
              version: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  version_number: { type: 'string', example: '1.0.0' },
                  status: { type: 'string', example: 'PUBLISHED' },
                  is_active: { type: 'boolean', example: true }
                }
              }
            }
          },
          branches: {
            type: 'object',
            properties: {
              users: { type: 'array', items: { type: 'object' } },
              features: { type: 'array', items: { type: 'object' } },
              technology: { type: 'array', items: { type: 'object' } },
              documents: { type: 'array', items: { type: 'object' } }
            }
          }
        }
      },

      // 7. 10 Documentation Sections Schemas
      AboutSectionRequest: {
        type: 'object',
        required: ['overview', 'objective', 'target_user'],
        properties: {
          overview: { type: 'string', minLength: 5, example: 'Platform terpadu pengelolaan pengetahuan teknis enterprise.' },
          objective: { type: 'string', minLength: 5, example: 'Menjaga integritas dokumentasi arsitektur dengan tanda tangan kriptografi.' },
          target_user: { type: 'string', minLength: 3, example: 'Engineer, Team Leader, Manager, dan VP' }
        }
      },
      AboutSectionDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' }
            }
          },
          { $ref: '#/components/schemas/AboutSectionRequest' }
        ]
      },
      InformationSectionRequest: {
        type: 'object',
        properties: {
          status: { type: 'string', maxLength: 50, nullable: true, example: 'ACTIVE' },
          first_developed: { type: 'string', nullable: true, example: '2026-01-15' },
          last_updated: { type: 'string', nullable: true, example: '2026-10-29' },
          total_users: { type: 'string', maxLength: 50, nullable: true, example: '1500+ Pengguna Internal' },
          developer: { type: 'string', maxLength: 150, nullable: true, example: 'Tim IT Digital Development' }
        }
      },
      InformationSectionDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' }
            }
          },
          { $ref: '#/components/schemas/InformationSectionRequest' }
        ]
      },
      LinkItemRequest: {
        type: 'object',
        required: ['link_type', 'label', 'url'],
        properties: {
          link_type: { type: 'string', example: 'REPOSITORY' },
          label: { type: 'string', example: 'GitLab Repository' },
          url: { type: 'string', format: 'uri', example: 'https://gitlab.internal.local/kms/backend' }
        }
      },
      BatchLinksRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/LinkItemRequest' } }
        }
      },
      LinkItemDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' },
              created_at: { type: 'string', format: 'date-time' }
            }
          },
          { $ref: '#/components/schemas/LinkItemRequest' }
        ]
      },
      RoleItemRequest: {
        type: 'object',
        required: ['role_name'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          role_name: { type: 'string', example: 'Administrator' },
          access_level: { type: 'string', nullable: true, example: 'FULL_ACCESS' },
          description: { type: 'string', nullable: true, example: 'Pengelola penuh konfigurasi aplikasi' }
        }
      },
      BatchRolesRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/RoleItemRequest' } }
        }
      },
      AppRoleItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          application_version_id: { type: 'string', format: 'uuid' },
          role_name: { type: 'string', example: 'Administrator' },
          access_level: { type: 'string', nullable: true, example: 'FULL_ACCESS' },
          description: { type: 'string', nullable: true },
          created_at: { type: 'string', format: 'date-time' }
        }
      },
      FeatureRequest: {
        type: 'object',
        required: ['feature_name', 'description'],
        properties: {
          feature_name: { type: 'string', example: 'Cryptographic Approval Engine' },
          description: { type: 'string', example: 'Persetujuan berjenjang 4-tier dengan HMAC-SHA256' },
          build_date: { type: 'string', nullable: true, example: '2026-06-01' },
          last_updated: { type: 'string', nullable: true, example: '2026-10-29' },
          role_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      CreateFeatureFlowRequest: {
        type: 'object',
        required: ['flow_name', 'flow_type'],
        properties: {
          flow_name: { type: 'string', example: 'Alur Persetujuan Dokumen' },
          flow_type: { type: 'string', example: 'SEQUENCE_DIAGRAM' },
          source_url: { type: 'string', nullable: true, example: 'https://mermaid.live/kms' },
          preview_url: { type: 'string' },
          description: { type: 'string', nullable: true },
          image: { type: 'string', format: 'binary', description: 'File gambar diagram alur' }
        }
      },
      CreateFeatureScreenRequest: {
        type: 'object',
        required: ['screen_name'],
        properties: {
          screen_name: { type: 'string', example: 'Halaman Dashboard Utama' },
          description: { type: 'string', nullable: true },
          image_url: { type: 'string' },
          image: { type: 'string', format: 'binary', description: 'File gambar tampilan layar (mockup)' }
        }
      },
      FeatureFlowDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          feature_id: { type: 'string', format: 'uuid' },
          flow_name: { type: 'string', example: 'Alur Persetujuan Dokumen' },
          flow_type: { type: 'string', example: 'SEQUENCE_DIAGRAM' },
          source_url: { type: 'string', nullable: true },
          preview_url: { type: 'string', example: '/storage/public/applications/uuid/versions/uuid/flows/flow.png' },
          description: { type: 'string', nullable: true },
          created_at: { type: 'string', format: 'date-time' }
        }
      },
      FeatureScreenDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          feature_id: { type: 'string', format: 'uuid' },
          screen_name: { type: 'string', example: 'Halaman Dashboard Utama' },
          description: { type: 'string', nullable: true },
          image_url: { type: 'string', example: '/storage/public/applications/uuid/versions/uuid/screens/screen.png' },
          created_at: { type: 'string', format: 'date-time' }
        }
      },
      FeatureItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          application_version_id: { type: 'string', format: 'uuid' },
          feature_name: { type: 'string', example: 'Cryptographic Approval Engine' },
          description: { type: 'string' },
          build_date: { type: 'string', format: 'date-time', nullable: true },
          last_updated: { type: 'string', format: 'date-time', nullable: true },
          roles: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                role_name: { type: 'string' }
              }
            }
          },
          flows: { type: 'array', items: { $ref: '#/components/schemas/FeatureFlowDto' } },
          screens: { type: 'array', items: { $ref: '#/components/schemas/FeatureScreenDto' } }
        }
      },
      ArchitectureLayerItemRequest: {
        type: 'object',
        required: ['layer_order', 'layer_name', 'layer_type'],
        properties: {
          layer_order: { type: 'integer', minimum: 1, example: 1 },
          layer_name: { type: 'string', example: 'API Gateway & Guards' },
          layer_type: { type: 'string', example: 'PRESENTATION' },
          description: { type: 'string', nullable: true, example: 'Express + JWT + In-Memory PBAC' }
        }
      },
      BatchArchitectureRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/ArchitectureLayerItemRequest' } }
        }
      },
      ArchitectureLayerDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' },
              created_at: { type: 'string', format: 'date-time' }
            }
          },
          { $ref: '#/components/schemas/ArchitectureLayerItemRequest' }
        ]
      },
      TechStackItemRequest: {
        type: 'object',
        required: ['category', 'technology_name'],
        properties: {
          category: { type: 'string', example: 'Backend' },
          technology_name: { type: 'string', example: 'Node.js & TypeScript' },
          value: { type: 'string', nullable: true, example: 'v20.x / v5.6' }
        }
      },
      BatchTechStackRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/TechStackItemRequest' } }
        }
      },
      TechStackItemDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' },
              created_at: { type: 'string', format: 'date-time' }
            }
          },
          { $ref: '#/components/schemas/TechStackItemRequest' }
        ]
      },
      HistoryItemRequest: {
        type: 'object',
        required: ['history_date', 'title', 'description'],
        properties: {
          history_date: { type: 'string', example: '2026-10-29' },
          title: { type: 'string', example: 'Rilis Perdana v1.0.0' },
          description: { type: 'string', example: 'Inisialisasi arsitektur KMS v2.0' }
        }
      },
      BatchHistoryRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/HistoryItemRequest' } }
        }
      },
      HistoryItemDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' },
              created_at: { type: 'string', format: 'date-time' }
            }
          },
          { $ref: '#/components/schemas/HistoryItemRequest' }
        ]
      },
      TeamMemberItemRequest: {
        type: 'object',
        required: ['role', 'name'],
        properties: {
          role: { type: 'string', example: 'Lead Backend Developer' },
          name: { type: 'string', example: 'Budi Santoso' },
          contact: { type: 'string', nullable: true, example: 'budi@kms.local' }
        }
      },
      BatchTeamRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/TeamMemberItemRequest' } }
        }
      },
      TeamMemberDto: {
        allOf: [
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_version_id: { type: 'string', format: 'uuid' },
              created_at: { type: 'string', format: 'date-time' }
            }
          },
          { $ref: '#/components/schemas/TeamMemberItemRequest' }
        ]
      },
      UploadDocumentRequest: {
        type: 'object',
        required: ['document_name', 'category', 'file'],
        properties: {
          document_name: { type: 'string', example: 'Dokumen Spesifikasi FSD KMS' },
          category: { type: 'string', example: 'FSD' },
          version_number: { type: 'string', default: '1.0.0', example: '1.0.0' },
          summary: { type: 'string', nullable: true, example: 'Spesifikasi teknis arsitektur KMS' },
          total_pages: { type: 'integer', nullable: true, example: 24 },
          file: { type: 'string', format: 'binary', description: 'Berkas dokumen fisik (PDF, DOCX, XLSX, ZIP, PNG, JPEG maks 25MB)' }
        }
      },
      ApplySoldesImportRequest: {
        type: 'object',
        required: ['parse_job_id', 'selected_sections'],
        properties: {
          parse_job_id: { type: 'string', example: 'a1b2c3d4e5f6' },
          selected_sections: {
            type: 'array',
            items: { type: 'integer', minimum: 1, maximum: 10 },
            example: [1, 2, 4, 5, 6, 7, 10]
          },
          merge_mode: { type: 'string', enum: ['SMART_MERGE', 'OVERWRITE'], default: 'SMART_MERGE' },
          image_mappings: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                image_id: { type: 'string', example: 'img_01' },
                category: {
                  type: 'string',
                  enum: [
                    'ROLE_USE_CASE',
                    'FEATURE_FLOW',
                    'FEATURE_SCREEN',
                    'ARCH_SYSTEM',
                    'ARCH_ERD',
                    'ARCH_COMPONENT',
                    'SKIP'
                  ]
                },
                title: { type: 'string', example: 'Use Case Diagram KMS' },
                description: { type: 'string' },
                matched_feature_name: { type: 'string', nullable: true }
              }
            }
          }
        }
      },
      GenerateFromSectionsRequest: {
        type: 'object',
        properties: {
          document_type: { type: 'string', enum: ['SDD', 'UAT', 'BOTH'], default: 'BOTH' },
          mode: { type: 'string', enum: ['AI_ENRICHED', 'DIRECT_EXPORT'], default: 'AI_ENRICHED' },
          template_id: { type: 'string', default: 'premco' },
          sync_missing_diagrams: { type: 'boolean', default: true },
          include_drawio_bundle: { type: 'boolean', default: true }
        }
      },
      DocumentItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          application_version_id: { type: 'string', format: 'uuid' },
          document_name: { type: 'string', example: 'Dokumen Spesifikasi FSD KMS' },
          category: { type: 'string', example: 'FSD' },
          version_number: { type: 'string', example: '1.0.0' },
          summary: { type: 'string', nullable: true },
          total_pages: { type: 'integer', nullable: true, example: 24 },
          file_name: { type: 'string', example: 'fsd-kms-v1.pdf' },
          file_path: { type: 'string', example: '/storage/private/applications/uuid/versions/uuid/documents/file.pdf' },
          file_hash: { type: 'string', example: '21a568f9b6fdd488ef0f74a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2' },
          file_extension: { type: 'string', example: 'pdf' },
          file_size: { type: 'integer', example: 1048576 },
          last_updated: { type: 'string', format: 'date-time' }
        }
      },
      AllSectionsResponseDto: {
        type: 'object',
        properties: {
          version_id: { type: 'string', format: 'uuid' },
          version_number: { type: 'string', example: '1.0.0' },
          status: { type: 'string', example: 'DRAFT' },
          is_active: { type: 'boolean', example: false },
          sections: {
            type: 'object',
            properties: {
              about: { $ref: '#/components/schemas/AboutSectionDto' },
              information: { $ref: '#/components/schemas/InformationSectionDto' },
              links: { type: 'array', items: { $ref: '#/components/schemas/LinkItemDto' } },
              roles: { type: 'array', items: { $ref: '#/components/schemas/AppRoleItemDto' } },
              features: { type: 'array', items: { $ref: '#/components/schemas/FeatureItemDto' } },
              architecture: { type: 'array', items: { $ref: '#/components/schemas/ArchitectureLayerDto' } },
              tech_stacks: { type: 'array', items: { $ref: '#/components/schemas/TechStackItemDto' } },
              history: { type: 'array', items: { $ref: '#/components/schemas/HistoryItemDto' } },
              team: { type: 'array', items: { $ref: '#/components/schemas/TeamMemberDto' } },
              documents: { type: 'array', items: { $ref: '#/components/schemas/DocumentItemDto' } }
            }
          }
        }
      },

      // 8. Multi-Tier Approvals Schemas
      ApprovalActionRequest: {
        type: 'object',
        required: ['action'],
        properties: {
          action: { type: 'string', enum: ['APPROVED', 'REJECTED'], example: 'APPROVED' },
          comments: {
            type: 'string',
            nullable: true,
            example: 'Dokumentasi arsitektur dan 10 seksi telah lengkap dan terverifikasi.'
          }
        }
      },
      ApprovalLogItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          approval_code: { type: 'string', example: 'APR-20261029-BC0CE41A' },
          application_version_id: { type: 'string', format: 'uuid' },
          version_number: { type: 'string', example: '1.0.0' },
          application_id: { type: 'string', format: 'uuid' },
          application_name: { type: 'string', example: 'KMS Enterprise Portal' },
          project_name: { type: 'string', example: 'Transformasi Core ERP 2026' },
          division: { type: 'string', example: 'IT Digital Development' },
          tier_level: { type: 'string', enum: ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP'], example: 'TEAM_LEADER' },
          action: { type: 'string', enum: ['APPROVED', 'REJECTED'], example: 'APPROVED' },
          comments: { type: 'string', nullable: true },
          content_hash: { type: 'string', example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
          signature_hash: { type: 'string', example: '8f4c2a1b9e0d7c6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f' },
          ip_address: { type: 'string', example: '127.0.0.1' },
          user_agent: { type: 'string' },
          approver: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
              email: { type: 'string', format: 'email' },
              job_title: { type: 'string', nullable: true }
            }
          },
          action_at: { type: 'string', format: 'date-time' }
        }
      },
      PendingApprovalItemDto: {
        type: 'object',
        properties: {
          version_id: { type: 'string', format: 'uuid' },
          version_number: { type: 'string', example: '1.0.0' },
          status: { type: 'string', example: 'IN_REVIEW' },
          change_note: { type: 'string', nullable: true },
          submitted_by: { $ref: '#/components/schemas/UserSummaryDto' },
          updated_at: { type: 'string', format: 'date-time' },
          application: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              application_name: { type: 'string' },
              image_url: { type: 'string', nullable: true },
              project_id: { type: 'string', format: 'uuid' },
              project_name: { type: 'string' },
              division: { type: 'string', nullable: true }
            }
          },
          approval_progress: {
            type: 'object',
            properties: {
              approval_tier_target: { type: 'string', example: 'VP' },
              completed_tiers: { type: 'array', items: { type: 'string' }, example: ['PIC'] },
              current_pending_tier: { type: 'string', nullable: true, example: 'TEAM_LEADER' },
              can_act_now: { type: 'boolean', example: true }
            }
          },
          recent_logs: { type: 'array', items: { type: 'object' } }
        }
      },
      ApprovalActionResultDto: {
        type: 'object',
        properties: {
          version_id: { type: 'string', format: 'uuid' },
          application_id: { type: 'string', format: 'uuid' },
          version_number: { type: 'string', example: '1.0.0' },
          previous_status: { type: 'string', example: 'IN_REVIEW' },
          current_status: { type: 'string', example: 'PUBLISHED' },
          is_active: { type: 'boolean', example: true },
          executed_tier: { type: 'string', example: 'VP' },
          approval_tier_target: { type: 'string', example: 'VP' },
          next_pending_tier: { type: 'string', nullable: true, example: null },
          auto_published: { type: 'boolean', example: true },
          approval_log: { type: 'object' }
        }
      },
      IntegrityVerificationResultDto: {
        type: 'object',
        properties: {
          version_id: { type: 'string', format: 'uuid' },
          version_number: { type: 'string', example: '1.0.0' },
          status: { type: 'string', example: 'PUBLISHED' },
          is_active: { type: 'boolean', example: true },
          integrity_status: { type: 'string', enum: ['INTEGRITY_VALID', 'TAMPER_DETECTED'], example: 'INTEGRITY_VALID' },
          is_verified: { type: 'boolean', example: true },
          cryptographic_check: {
            type: 'object',
            properties: {
              live_content_hash: { type: 'string' },
              live_signature_hash: { type: 'string' },
              recorded_content_hash: { type: 'string', nullable: true },
              recorded_signature_hash: { type: 'string', nullable: true },
              snapshot_match: { type: 'boolean', example: true },
              latest_approval_code: { type: 'string', nullable: true },
              latest_approved_tier: { type: 'string', nullable: true },
              latest_approved_at: { type: 'string', format: 'date-time', nullable: true }
            }
          },
          physical_documents_check: {
            type: 'object',
            properties: {
              total_documents: { type: 'integer', example: 1 },
              all_files_intact: { type: 'boolean', example: true },
              files: { type: 'array', items: { type: 'object' } }
            }
          },
          verified_at: { type: 'string', format: 'date-time' }
        }
      },

      // 9. Users & Assignments Schemas
      CreateUserRequest: {
        type: 'object',
        required: ['function_id', 'role_id', 'name', 'email', 'password'],
        properties: {
          function_id: { type: 'string', format: 'uuid' },
          role_id: { type: 'string', format: 'uuid' },
          name: { type: 'string', minLength: 2, maxLength: 150, example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'budi@kms.local' },
          password: { type: 'string', minLength: 6, maxLength: 100, example: 'Secret123!' },
          job_title: { type: 'string', nullable: true, example: 'Lead Backend Developer' },
          application_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      UpdateUserRequest: {
        type: 'object',
        properties: {
          function_id: { type: 'string', format: 'uuid' },
          role_id: { type: 'string', format: 'uuid' },
          name: { type: 'string', minLength: 2, maxLength: 150, example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'budi@kms.local' },
          password: { type: 'string', minLength: 6, maxLength: 100 },
          job_title: { type: 'string', nullable: true, example: 'Lead Backend Developer' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'NON_ACTIVE'], example: 'ACTIVE' },
          is_active: { type: 'boolean', example: true },
          application_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      SyncUserApplicationsRequest: {
        type: 'object',
        required: ['application_ids'],
        properties: {
          application_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      UserOptionItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'budi@kms.local' },
          job_title: { type: 'string', nullable: true },
          role_code: { type: 'string', example: 'ROLE_DEVELOPER' },
          role_name: { type: 'string', example: 'Developer / Pegawai Teknis' },
          function_id: { type: 'string', format: 'uuid' },
          division: { type: 'string', example: 'IT Digital Development' }
        }
      },
      UserItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'budi@kms.local' },
          job_title: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'ACTIVE' },
          is_active: { type: 'boolean', example: true },
          role_id: { type: 'string', format: 'uuid' },
          role_code: { type: 'string', example: 'ROLE_DEVELOPER' },
          role_name: { type: 'string', example: 'Developer / Pegawai Teknis' },
          function_id: { type: 'string', format: 'uuid' },
          division: { type: 'string', example: 'IT Digital Development' },
          assigned_applications_count: { type: 'integer', example: 3 },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },

      // 10. Dynamic Roles & PBAC Schemas
      CreateRoleRequest: {
        type: 'object',
        required: ['role_name', 'role_code'],
        properties: {
          role_name: { type: 'string', minLength: 2, maxLength: 100, example: 'Intern / Anak Magang' },
          role_code: { type: 'string', minLength: 3, maxLength: 50, example: 'ROLE_INTERN' },
          description: { type: 'string', nullable: true, example: 'Akses baca dokumentasi aplikasi yang ditugaskan oleh PIC' },
          permission_codes: {
            type: 'array',
            items: { type: 'string' },
            example: ['PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW']
          },
          permission_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      UpdateRoleRequest: {
        type: 'object',
        properties: {
          role_name: { type: 'string', minLength: 2, maxLength: 100, example: 'Junior Developer Intern' },
          description: { type: 'string', nullable: true, example: 'Deskripsi peran diperbarui' },
          permission_codes: {
            type: 'array',
            items: { type: 'string' },
            example: ['PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW', 'DOC_SECTION_ABOUT_EDIT'],
            description: 'Opsional: perbarui matriks permissions sekaligus dalam 1 request atomik (memerlukan ROLE_UPDATE_PERMISSIONS)'
          },
          permission_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      UpdateRolePermissionsRequest: {
        type: 'object',
        properties: {
          permission_codes: {
            type: 'array',
            items: { type: 'string' },
            example: ['PROJECT_VIEW', 'APPLICATION_VIEW', 'VERSION_VIEW', 'DOC_SECTION_ABOUT_EDIT']
          },
          permission_ids: { type: 'array', items: { type: 'string', format: 'uuid' } }
        }
      },
      PermissionItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          permission_code: { type: 'string', example: 'PROJECT_VIEW' },
          permission_name: { type: 'string', example: 'View Projects' },
          module: { type: 'string', example: 'PROJECT' },
          type: { type: 'string', example: 'READ' },
          description: { type: 'string', nullable: true, example: 'Lihat daftar proyek' }
        }
      },
      PermissionsCatalogDto: {
        type: 'object',
        properties: {
          total_permissions: { type: 'integer', example: 43 },
          grouped_by_module: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                module: { type: 'string', example: 'PROJECT' },
                permissions: { type: 'array', items: { $ref: '#/components/schemas/PermissionItemDto' } }
              }
            }
          },
          items: { type: 'array', items: { $ref: '#/components/schemas/PermissionItemDto' } }
        }
      },
      RoleItemDto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          role_name: { type: 'string', example: 'Department Manager' },
          role_code: { type: 'string', example: 'ROLE_MANAGER' },
          description: { type: 'string', nullable: true },
          is_system: { type: 'boolean', example: true },
          users_count: { type: 'integer', example: 4 },
          permissions_count: { type: 'integer', example: 24 },
          permission_codes: { type: 'array', items: { type: 'string' } },
          permissions: { type: 'array', items: { $ref: '#/components/schemas/PermissionItemDto' } },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      }
    }
  },
  security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  paths: {
    // 0. System & Health
    '/': {
      get: {
        tags: ['0. System & Health'],
        summary: 'Root API Overview & Katalog Endpoint KMS',
        security: [],
        responses: {
          200: okResponse('Welcome to Enterprise Knowledge Management System (KMS) Backend API', { type: 'object' })
        }
      }
    },
    '/health': {
      get: {
        tags: ['0. System & Health'],
        summary: 'Healthcheck Status Server KMS',
        security: [],
        responses: {
          200: okResponse('KMS Backend Service Online', refSchema('HealthStatusDto'))
        }
      }
    },

    // 1. Authentication
    '/auth/login': {
      post: {
        tags: ['1. Authentication'],
        summary: '[Publik] Login pengguna & set HttpOnly JWT Cookie (kms_token)',
        security: [],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('LoginRequest') } }
        },
        responses: {
          200: okResponse('Autentikasi berhasil. Sesi cookie telah dibuat.', refSchema('AuthResponseDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422],
          429: commonErrorResponses[429]
        }
      }
    },
    '/auth/me': {
      get: {
        tags: ['1. Authentication'],
        summary: '[Auth Guard] Ambil profil sesi pengguna aktif beserta daftar permissions (PermissionCache)',
        responses: {
          200: okResponse('Profil sesi pengguna berhasil diambil.', refSchema('AuthResponseDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      }
    },
    '/auth/logout': {
      post: {
        tags: ['1. Authentication'],
        summary: '[Auth Guard] Logout pengguna & hapus HttpOnly JWT Cookie',
        responses: {
          200: okResponse('Sesi pengguna berhasil diakhiri.', { type: 'object', nullable: true, example: null })
        }
      }
    },
    '/auth/change-password': {
      patch: {
        tags: ['1. Authentication'],
        summary: '[Auth Guard] Ubah password pengguna yang sedang login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword', 'confirmPassword'],
                properties: {
                  currentPassword: { type: 'string', example: 'OldPassword123!' },
                  newPassword: { type: 'string', example: 'NewPassword123!' },
                  confirmPassword: { type: 'string', example: 'NewPassword123!' }
                }
              }
            }
          }
        },
        responses: {
          200: okResponse('Password berhasil diperbarui.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },

    // 2. Dashboard, notifications (SSE), & global search
    '/dashboard/summary': {
      get: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard / Scoped] Executive Summary Dashboard (Counts, Status Distributions, & Aktivitas Terbaru)',
        responses: {
          200: okResponse('Ringkasan eksekutif Dashboard KMS berhasil diambil.', refSchema('DashboardSummaryDto')),
          401: commonErrorResponses[401]
        }
      }
    },
    '/search': {
      get: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard / Scoped] Global Omnibox Search paralel melintasi Applications, Projects, Features, dan Documents',
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string', example: 'KMS' } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 5 } }
        ],
        responses: {
          200: okResponse('Pencarian global berhasil dieksekusi.', refSchema('GlobalSearchResultDto')),
          401: commonErrorResponses[401]
        }
      }
    },
    '/notifications/stream': {
      get: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard] Real-Time Server-Sent Events (SSE) Stream untuk menerima notifikasi langsung di browser',
        responses: {
          200: { description: 'Stream text/event-stream terbuka (event: connected, notification, unread_count_updated).' },
          401: commonErrorResponses[401]
        }
      }
    },
    '/notifications': {
      get: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard] Daftar Riwayat Notifikasi pengguna beserta unread_count & Reference UUIDs untuk navigasi Frontend',
        description:
          'Setiap item notifikasi menyediakan `reference_type` (`PROJECT` | `APPLICATION` | `VERSION`), `reference_id`, `project_id`, `application_id`, dan `version_id` tanpa URL hardcode agar Frontend memiliki kendali penuh atas routing:\n' +
          '- `PROJECT_ASSIGNED` -> `/projects/{project_id}`\n' +
          '- `APPLICATION_ASSIGNED` / `APPLICATION_STATUS_CHANGED` -> `/projects/{project_id}/applications/{application_id}`\n' +
          '- `RESOURCE_UNASSIGNED` -> Tandai dibaca / arahkan ke katalog `/projects` atau `/applications` (jangan ke detail resource karena akses sudah dicabut)\n' +
          '- `DOCUMENT_UPLOADED_BY_MEMBER` -> `/projects/{project_id}/applications/{application_id}/versions/{version_id}?tab=documents`\n' +
          '- `APPROVAL_REQUIRED` / `VERSION_RESUBMITTED` / `VERSION_APPROVED` / `VERSION_REJECTED` -> `/projects/{project_id}/applications/{application_id}/versions/{version_id}?tab=approval`\n' +
          '- `SECURITY_TAMPER_ALERT` -> `/projects/{project_id}/applications/{application_id}/versions/{version_id}?tab=verify`\n' +
          '- `VERSION_DRAFT_CREATED` -> `/projects/{project_id}/applications/{application_id}/versions/{version_id}?tab=about`\n' +
          '- `VERSION_PUBLISHED` -> `/projects/{project_id}/applications/{application_id}/versions/{version_id}`',
        parameters: [
          { name: 'unread_only', in: 'query', schema: { type: 'boolean', default: false } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } }
        ],
        responses: {
          200: okResponse('Daftar notifikasi berhasil diambil.', refSchema('NotificationListResponseDto')),
          401: commonErrorResponses[401]
        }
      }
    },
    '/notifications/read-all': {
      patch: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard] Tandai seluruh notifikasi pengguna sebagai sudah dibaca (is_read = true)',
        responses: {
          200: okResponse('Seluruh notifikasi berhasil ditandai sebagai telah dibaca.', refSchema('NotificationMarkAllReadResponseDto')),
          401: commonErrorResponses[401]
        }
      }
    },
    '/notifications/{notificationId}/read': {
      patch: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard] Tandai 1 notifikasi sebagai sudah dibaca',
        parameters: [{ name: 'notificationId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Notifikasi berhasil ditandai sebagai telah dibaca.', refSchema('NotificationMarkReadResponseDto')),
          401: commonErrorResponses[401],
          404: commonErrorResponses[404]
        }
      }
    },
    '/notifications/{notificationId}': {
      delete: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard] Hapus 1 notifikasi dari kotak masuk pengguna (Soft Delete)',
        parameters: [{ name: 'notificationId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Notifikasi berhasil dihapus.', {
            type: 'object',
            properties: {
              deleted_id: { type: 'string', format: 'uuid' },
              unread_count: { type: 'integer', example: 2 }
            }
          }),
          401: commonErrorResponses[401],
          404: commonErrorResponses[404]
        }
      }
    },
    '/notifications/{notificationId}/restore': {
      patch: {
        tags: ['2. Dashboard & Search'],
        summary: '[Auth Guard] Pulihkan 1 notifikasi yang sebelumnya terhapus (Undo / Restore Soft Delete)',
        parameters: [{ name: 'notificationId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Notifikasi berhasil dipulihkan.', {
            type: 'object',
            properties: {
              restored_id: { type: 'string', format: 'uuid' },
              unread_count: { type: 'integer', example: 3 }
            }
          }),
          401: commonErrorResponses[401],
          404: commonErrorResponses[404]
        }
      }
    },

    // 3. Functions
    '/functions': {
      get: {
        tags: ['3. Functions (Divisi)'],
        summary: '[Izin: FUNCTION_VIEW] Daftar seluruh Divisi / Fungsi organisasi',
        parameters: paginationQueryParams,
        responses: {
          200: okResponse('Daftar divisi berhasil diambil.', arrayOfRef('FunctionItemDto'), true),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['3. Functions (Divisi)'],
        summary: '[Izin: FUNCTION_CREATE] Buat Divisi / Fungsi baru',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('CreateFunctionRequest') } }
        },
        responses: {
          201: okResponse('Divisi baru berhasil dibuat.', refSchema('FunctionItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },
    '/functions/{functionId}': {
      get: {
        tags: ['3. Functions (Divisi)'],
        summary: '[Izin: FUNCTION_VIEW] Detail Divisi beserta daftar proyek di bawahnya',
        parameters: [{ name: 'functionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Detail divisi berhasil diambil.', refSchema('FunctionItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      },
      put: {
        tags: ['3. Functions (Divisi)'],
        summary: '[Izin: FUNCTION_UPDATE] Perbarui informasi Divisi',
        parameters: [{ name: 'functionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('UpdateFunctionRequest') } }
        },
        responses: {
          200: okResponse('Data divisi berhasil diperbarui.', refSchema('FunctionItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      },
      delete: {
        tags: ['3. Functions (Divisi)'],
        summary: '[Izin: FUNCTION_DELETE] Hapus Divisi (Hanya jika tidak memiliki proyek atau pengguna terkait)',
        parameters: [{ name: 'functionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Divisi berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },

    // 4. Projects
    '/projects': {
      get: {
        tags: ['4. Projects'],
        summary: '[Izin: PROJECT_VIEW / Scoped] Daftar Proyek (Otomatis difilter sesuai penugasan proyek ATAU aplikasi)',
        parameters: [
          ...paginationQueryParams,
          { name: 'function_id', in: 'query', schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Daftar proyek berhasil diambil.', arrayOfRef('ProjectItemDto'), true),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['4. Projects'],
        summary: '[Izin: PROJECT_CREATE] Buat Proyek baru sekaligus unggah gambar sampul opsional (multipart/form-data field: image ATAU application/json)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: refSchema('CreateProjectRequest') },
            'application/json': { schema: refSchema('CreateProjectRequest') }
          }
        },
        responses: {
          201: okResponse('Proyek baru berhasil dibuat.', refSchema('ProjectItemDto')),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422],
          429: commonErrorResponses[429]
        }
      }
    },
    '/projects/{projectId}': {
      get: {
        tags: ['4. Projects'],
        summary: '[Izin: PROJECT_VIEW] Detail Proyek (Hanya menampilkan aplikasi yang berada dalam wewenang pengguna)',
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Detail proyek berhasil diambil.', refSchema('ProjectDetailDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      },
      put: {
        tags: ['4. Projects'],
        summary: '[Izin: PROJECT_UPDATE] Perbarui informasi, kepemimpinan (TL, Manager, VP), & gambar sampul Proyek (multipart/form-data field: image ATAU application/json)',
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: refSchema('UpdateProjectRequest') },
            'application/json': { schema: refSchema('UpdateProjectRequest') }
          }
        },
        responses: {
          200: okResponse('Data proyek berhasil diperbarui.', refSchema('ProjectItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      },
      delete: {
        tags: ['4. Projects'],
        summary: '[Izin: PROJECT_DELETE] Hapus Proyek (Hanya jika tidak memiliki aplikasi terkait)',
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Proyek berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },

    // 5. Applications
    '/applications': {
      get: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_VIEW / Scoped] Daftar Aplikasi sesuai cakupan akses pengguna',
        parameters: [
          ...paginationQueryParams,
          { name: 'project_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'development_status', in: 'query', schema: { type: 'string', enum: ['DEVELOPMENT', 'PRODUCTION', 'MAINTENANCE', 'DEPRECATED'] } }
        ],
        responses: {
          200: okResponse('Daftar aplikasi berhasil diambil.', arrayOfRef('ApplicationItemDto'), true),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_CREATE] Buat Aplikasi baru (Mendukung JSON atau multipart/form-data field icon Max 10MB; Auto-init 1.0.0 DRAFT)',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: refSchema('CreateApplicationRequest') },
            'multipart/form-data': { schema: refSchema('CreateApplicationMultipartRequest') }
          }
        },
        responses: {
          201: okResponse('Aplikasi baru berhasil dibuat beserta inisialisasi versi 1.0.0 DRAFT.', refSchema('ApplicationItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}': {
      get: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_VIEW] Detail Aplikasi beserta daftar anggota tim dan seluruh versinya',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Detail aplikasi berhasil diambil.', refSchema('ApplicationItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      },
      put: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_UPDATE] Perbarui informasi induk & ikon/logo Aplikasi (multipart/form-data field: icon ATAU application/json)',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': { schema: refSchema('UpdateApplicationRequest') },
            'application/json': { schema: refSchema('UpdateApplicationRequest') }
          }
        },
        responses: {
          200: okResponse('Data aplikasi berhasil diperbarui.', refSchema('ApplicationItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      },
      delete: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_DELETE] Hapus Aplikasi (Hanya diizinkan jika belum memiliki versi PUBLISHED)',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Aplikasi berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/users': {
      post: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_ASSIGN_USER] Tugaskan anggota tim (Developer / Anak Magang / QA) ke dalam Aplikasi',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('AssignUsersRequest') } }
        },
        responses: {
          200: okResponse('Pengguna berhasil ditugaskan ke dalam aplikasi.', {
            type: 'object',
            properties: {
              application_id: { type: 'string', format: 'uuid' },
              total_members: { type: 'integer', example: 3 }
            }
          }),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/users/{userId}': {
      delete: {
        tags: ['5. Applications'],
        summary: '[Izin: APPLICATION_ASSIGN_USER] Hapus anggota tim dari Aplikasi',
        parameters: [
          { name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Pengguna berhasil dihapus dari daftar anggota aplikasi.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },

    // 6. Versions, deep cloning, & mindmap
    '/applications/{appId}/mindmap': {
      get: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: APPLICATION_VIEW] Virtual Mindmap untuk versi aktif aplikasi (4 Cabang: Users, Features, Tech, Docs)',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Virtual Mindmap aplikasi berhasil diagregasi.', refSchema('MindmapResponseDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/mindmap': {
      get: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: VERSION_VIEW] Virtual Mindmap untuk versi aplikasi spesifik (:versionId)',
        parameters: appVersionParams,
        responses: {
          200: okResponse('Virtual Mindmap aplikasi berhasil diagregasi.', refSchema('MindmapResponseDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions': {
      get: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: VERSION_VIEW] Daftar seluruh versi dari suatu aplikasi',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Daftar versi aplikasi berhasil diambil.', arrayOfRef('VersionItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: VERSION_CREATE] Add Version (Deep-Clone 10 seksi dokumentasi & berkas fisik ke DRAFT baru atomik)',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('AddVersionRequest') } }
        },
        responses: {
          201: okResponse('Versi baru berhasil dibuat dalam status DRAFT melalui deep-cloning.', refSchema('VersionItemDto')),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}': {
      get: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: VERSION_VIEW] Detail metadata Versi beserta riwayat log persetujuannya',
        parameters: appVersionParams,
        responses: {
          200: okResponse('Detail versi aplikasi berhasil diambil.', refSchema('VersionItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      },
      delete: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: VERSION_DELETE] Hapus Versi DRAFT/REJECTED (Versi PUBLISHED dan IN_REVIEW terkunci)',
        parameters: appVersionParams,
        responses: {
          200: okResponse('Versi draft berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/submit': {
      post: {
        tags: ['6. Versions & Deep-Clone'],
        summary: '[Izin: PIC / Member / Team Leader / Super Admin] Submit Versi DRAFT/REJECTED ke IN_REVIEW (Menunggu Persetujuan Tier 1 PIC)',
        parameters: appVersionParams,
        requestBody: {
          required: false,
          content: { 'application/json': { schema: refSchema('SubmitVersionRequest') } }
        },
        responses: {
          200: okResponse(
            'Versi dokumen berhasil diajukan untuk peninjauan (status IN_REVIEW, menunggu persetujuan Tier 1 PIC).',
            refSchema('VersionItemDto')
          ),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },

    // 7. 10 Documentation sections
    '/applications/{appId}/versions/{versionId}/sections': {
      get: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW] Bulk Read seluruh 10 Seksi Dokumentasi sekaligus',
        parameters: appVersionParams,
        responses: {
          200: okResponse('Seluruh seksi dokumentasi versi berhasil diambil.', refSchema('AllSectionsResponseDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/about': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ABOUT_EDIT] Seksi 1 (About): Buat Ringkasan, Tujuan, & Target Pengguna Aplikasi',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('AboutSectionRequest') } }
        },
        responses: {
          200: okResponse('Seksi About berhasil disimpan.', refSchema('AboutSectionDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ABOUT_EDIT] Seksi 1 (About): Perbarui Ringkasan, Tujuan, & Target Pengguna Aplikasi',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('AboutSectionRequest') } }
        },
        responses: {
          200: okResponse('Seksi About berhasil disimpan.', refSchema('AboutSectionDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/information': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_INFO_EDIT] Seksi 2 (Information): Buat Informasi Operasional Aplikasi',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('InformationSectionRequest') } }
        },
        responses: {
          200: okResponse('Seksi Information berhasil disimpan.', refSchema('InformationSectionDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_INFO_EDIT] Seksi 2 (Information): Perbarui Informasi Operasional Aplikasi',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('InformationSectionRequest') } }
        },
        responses: {
          200: okResponse('Seksi Information berhasil disimpan.', refSchema('InformationSectionDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/links': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_LINKS_EDIT] Seksi 3 (Links): Tambah Tautan Eksternal (Single item atau Batch)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('LinkItemRequest') } }
        },
        responses: {
          201: okResponse('Tautan aplikasi berhasil ditambahkan.', refSchema('LinkItemDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_LINKS_EDIT] Seksi 3 (Links): Batch Replace daftar tautan ({ items: [...] })',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('BatchLinksRequest') } }
        },
        responses: {
          200: okResponse('Seksi Links berhasil diperbarui.', arrayOfRef('LinkItemDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/links/{linkId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_LINKS_EDIT] Seksi 3 (Links): Hapus 1 tautan aplikasi',
        parameters: [
          ...appVersionParams,
          { name: 'linkId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Tautan aplikasi berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/roles': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ROLES_EDIT] Seksi 4 (Roles): Tambah Peran Pengguna Aplikasi (Single atau Batch)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('RoleItemRequest') } }
        },
        responses: {
          201: okResponse('Peran aplikasi berhasil ditambahkan.', refSchema('AppRoleItemDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ROLES_EDIT] Seksi 4 (Roles): Batch Replace daftar peran (Sertakan id untuk peran existing)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('BatchRolesRequest') } }
        },
        responses: {
          200: okResponse('Seksi Roles berhasil diperbarui.', arrayOfRef('AppRoleItemDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/roles/{roleId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ROLES_EDIT] Seksi 4 (Roles): Hapus 1 peran pengguna aplikasi',
        parameters: [
          ...appVersionParams,
          { name: 'roleId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Peran aplikasi berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/features': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Features): Tambah Fitur Aplikasi beserta pemetaan role_ids',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('FeatureRequest') } }
        },
        responses: {
          201: okResponse('Fitur aplikasi berhasil ditambahkan.', refSchema('FeatureItemDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/features/{featureId}': {
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Features): Perbarui Fitur Aplikasi & pemetaan role_ids',
        parameters: [
          ...appVersionParams,
          { name: 'featureId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('FeatureRequest') } }
        },
        responses: {
          200: okResponse('Fitur aplikasi berhasil diperbarui.', refSchema('FeatureItemDto')),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      },
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Features): Hapus Fitur Aplikasi beserta flows & screens',
        parameters: [
          ...appVersionParams,
          { name: 'featureId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Fitur aplikasi berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/features/{featureId}/flows': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Flows): Tambah Diagram Alur Fitur (multipart field: image, Max 10MB)',
        parameters: [
          ...appVersionParams,
          { name: 'featureId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: { 'multipart/form-data': { schema: refSchema('CreateFeatureFlowRequest') } }
        },
        responses: {
          201: okResponse('Diagram alur proses fitur berhasil ditambahkan.', refSchema('FeatureFlowDto')),
          400: commonErrorResponses[400],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/features/{featureId}/flows/{flowId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Flows): Hapus Diagram Alur Fitur',
        parameters: [
          ...appVersionParams,
          { name: 'featureId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'flowId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Diagram alur proses fitur berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/features/{featureId}/screens': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Screens): Tambah Mockup Layar Fitur (multipart field: image, Max 10MB)',
        parameters: [
          ...appVersionParams,
          { name: 'featureId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: { 'multipart/form-data': { schema: refSchema('CreateFeatureScreenRequest') } }
        },
        responses: {
          201: okResponse('Mockup layar fitur berhasil ditambahkan.', refSchema('FeatureScreenDto')),
          400: commonErrorResponses[400],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/features/{featureId}/screens/{screenId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FEATURES_EDIT] Seksi 5 (Screens): Hapus Mockup Layar Fitur',
        parameters: [
          ...appVersionParams,
          { name: 'featureId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'screenId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Mockup layar fitur berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/architecture': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ARCH_EDIT] Seksi 6 (Architecture): Tambah Layer Arsitektur (Single item atau Batch)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('ArchitectureLayerItemRequest') } }
        },
        responses: {
          201: okResponse('Layer arsitektur berhasil ditambahkan.', refSchema('ArchitectureLayerDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ARCH_EDIT] Seksi 6 (Architecture): Batch Replace seluruh Layer Arsitektur ({ items: [...] })',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('BatchArchitectureRequest') } }
        },
        responses: {
          200: okResponse('Seksi Architecture Layers berhasil diperbarui.', arrayOfRef('ArchitectureLayerDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/architecture/{layerId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_ARCH_EDIT] Seksi 6 (Architecture): Hapus 1 Layer Arsitektur',
        parameters: [
          ...appVersionParams,
          { name: 'layerId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Layer arsitektur berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/tech-stacks': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_TECH_EDIT] Seksi 7 (Tech Stack): Tambah Item Teknologi (Single item atau Batch)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('TechStackItemRequest') } }
        },
        responses: {
          201: okResponse('Item teknologi berhasil ditambahkan.', refSchema('TechStackItemDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_TECH_EDIT] Seksi 7 (Tech Stack): Batch Replace seluruh Technology Stack ({ items: [...] })',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('BatchTechStackRequest') } }
        },
        responses: {
          200: okResponse('Seksi Technology Stack berhasil diperbarui.', arrayOfRef('TechStackItemDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/tech-stacks/{techId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_TECH_EDIT] Seksi 7 (Tech Stack): Hapus 1 Item Teknologi',
        parameters: [
          ...appVersionParams,
          { name: 'techId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Item teknologi berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/history': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_HISTORY_EDIT] Seksi 8 (History): Tambah Riwayat Pengembangan (Single item atau Batch)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('HistoryItemRequest') } }
        },
        responses: {
          201: okResponse('Riwayat pengembangan berhasil ditambahkan.', refSchema('HistoryItemDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_HISTORY_EDIT] Seksi 8 (History): Batch Replace seluruh Riwayat Pengembangan ({ items: [...] })',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('BatchHistoryRequest') } }
        },
        responses: {
          200: okResponse('Seksi Development History berhasil diperbarui.', arrayOfRef('HistoryItemDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/history/{historyId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_HISTORY_EDIT] Seksi 8 (History): Hapus 1 Riwayat Pengembangan',
        parameters: [
          ...appVersionParams,
          { name: 'historyId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Riwayat pengembangan berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/team': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_TEAM_EDIT] Seksi 9 (Team): Tambah Anggota Tim Pengembang (Single item atau Batch)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('TeamMemberItemRequest') } }
        },
        responses: {
          201: okResponse('Anggota tim pengembang berhasil ditambahkan.', refSchema('TeamMemberDto')),
          422: commonErrorResponses[422]
        }
      },
      put: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_TEAM_EDIT] Seksi 9 (Team): Batch Replace seluruh Anggota Tim Pengembang ({ items: [...] })',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('BatchTeamRequest') } }
        },
        responses: {
          200: okResponse('Seksi Team Developers berhasil diperbarui.', arrayOfRef('TeamMemberDto')),
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/team/{memberId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_TEAM_EDIT] Seksi 9 (Team): Hapus 1 Anggota Tim Pengembang',
        parameters: [
          ...appVersionParams,
          { name: 'memberId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Anggota tim pengembang berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/documents': {
      get: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW] Seksi 10 (Documents): Daftar seluruh dokumen teknis pada versi ini',
        parameters: appVersionParams,
        responses: {
          200: okResponse('Daftar dokumen teknis berhasil diambil.', arrayOfRef('DocumentItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FILES_UPLOAD] Seksi 10 (Documents): Unggah Berkas Dokumen Fisik (multipart field: file, Max 25MB, SHA-256 Otomatis)',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'multipart/form-data': { schema: refSchema('UploadDocumentRequest') } }
        },
        responses: {
          201: okResponse(
            'Dokumen berhasil diunggah dan sidik jari SHA-256 telah diverifikasi.',
            refSchema('DocumentItemDto')
          ),
          400: commonErrorResponses[400],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/documents/{docId}/download': {
      get: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW] Seksi 10 (Documents): Unduh Berkas Dokumen Fisik Terproteksi (Private Stream)',
        parameters: [
          ...appVersionParams,
          { name: 'docId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Binary file stream dokumen.' },
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/documents/{docId}': {
      delete: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FILES_DELETE] Seksi 10 (Documents): Hapus Dokumen beserta berkas fisiknya',
        parameters: [
          ...appVersionParams,
          { name: 'docId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: okResponse('Dokumen berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/soldes/parse': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FILES_UPLOAD] Flow 1: Unggah SolDes (.docx / .pdf, Max 25MB) untuk Ekstraksi ke 10 Section KMS',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary', description: 'Berkas SolDes (.docx atau .pdf)' }
                }
              }
            }
          }
        },
        responses: {
          202: okResponse('Proses ekstraksi dokumen SolDes dimulai.', { type: 'object' }),
          400: commonErrorResponses[400],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/soldes/parse/{jobId}': {
      get: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW] Flow 1: Poll Status & Preview Ekstraksi SolDes (10 Section + Thumbnail Gambar)',
        parameters: [
          ...appVersionParams,
          { name: 'jobId', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: okResponse('Status ekstraksi SolDes berhasil diambil.', { type: 'object' }),
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/soldes/apply': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: DOC_SECTION_FILES_UPLOAD] Flow 1: Terapkan Section Terpilih & Pemetaan Gambar dari SolDes ke DB KMS',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('ApplySoldesImportRequest') } }
        },
        responses: {
          200: okResponse('Hasil ekstraksi SolDes berhasil diterapkan ke seksi dokumentasi KMS.', { type: 'object' }),
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/documents/generate-from-sections': {
      post: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW / Upload di DRAFT] Flow 2: Generate SDD & UAT (.docx PREMCO) dari 10 Section KMS',
        parameters: appVersionParams,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('GenerateFromSectionsRequest') } }
        },
        responses: {
          202: okResponse('Proses generate dokumen SDD/UAT dari 10 Section KMS dimulai.', { type: 'object' }),
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/documents/generate-from-sections/{jobId}': {
      get: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW] Flow 2: Poll Status Generate dari 10 Section (Attach Section 10 di DRAFT / Read-Only di PUBLISHED)',
        parameters: [
          ...appVersionParams,
          { name: 'jobId', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: okResponse('Status generate dokumen dari 10 Section berhasil diambil.', { type: 'object' }),
          404: commonErrorResponses[404]
        }
      }
    },
    '/applications/{appId}/versions/{versionId}/documents/generate-from-sections/{jobId}/download': {
      get: {
        tags: ['7. 10 Documentation Sections'],
        summary: '[Izin: VERSION_VIEW] Flow 2: Unduh Stream .docx Hasil Generate dari 10 Section KMS',
        parameters: [
          ...appVersionParams,
          { name: 'jobId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'doc_type', in: 'query', required: false, schema: { type: 'string', enum: ['SDD', 'UAT'], default: 'SDD' } }
        ],
        responses: {
          200: { description: 'Binary .docx file stream.' },
          404: commonErrorResponses[404]
        }
      }
    },

    // 8. Multi-tier approvals
    '/approvals/pending': {
      get: {
        tags: ['8. Multi-Tier Approvals'],
        summary: '[Auth: Terkait Rantai Approval] Kotak Masuk Antrean Persetujuan (mode=my_turn atau mode=all_in_review)',
        parameters: [
          {
            name: 'mode',
            in: 'query',
            schema: { type: 'string', enum: ['my_turn', 'all_in_review'], default: 'my_turn' }
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } }
        ],
        responses: {
          200: okResponse(
            'Daftar antrean versi aplikasi yang menunggu giliran persetujuan Anda berhasil diambil.',
            arrayOfRef('PendingApprovalItemDto'),
            true
          ),
          401: commonErrorResponses[401]
        }
      }
    },
    '/approvals': {
      get: {
        tags: ['8. Multi-Tier Approvals'],
        summary: '[Izin: APPROVAL_VIEW_LOGS] Daftar Riwayat Audit Log Persetujuan Kriptografi',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'version_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'application_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'tier_level', in: 'query', schema: { type: 'string', enum: ['PIC', 'TEAM_LEADER', 'MANAGER', 'VP'] } },
          { name: 'action', in: 'query', schema: { type: 'string', enum: ['APPROVED', 'REJECTED'] } }
        ],
        responses: {
          200: okResponse('Riwayat jejak audit persetujuan berhasil diambil.', arrayOfRef('ApprovalLogItemDto'), true),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      }
    },
    '/approvals/{versionId}/action': {
      post: {
        tags: ['8. Multi-Tier Approvals'],
        summary: '[Strict Assignment: PIC | TEAM_LEADER | MANAGER | VP] Eksekusi Persetujuan Berjenjang + Tanda Tangan Kriptografi',
        parameters: [{ name: 'versionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('ApprovalActionRequest') } }
        },
        responses: {
          200: okResponse(
            'Tindakan persetujuan berhasil dicatat.',
            refSchema('ApprovalActionResultDto')
          ),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/approvals/{versionId}/verify': {
      get: {
        tags: ['8. Multi-Tier Approvals'],
        summary: '[Izin: APPROVAL_VERIFY_INTEGRITY] Verifikasi Integritas Kriptografi On-Demand (Canonical JSON SHA-256 + HMAC-SHA256)',
        parameters: [{ name: 'versionId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse(
            'Verifikasi kriptografi valid: tidak ditemukan modifikasi ilegal pada snapshot dokumen maupun berkas fisik.',
            refSchema('IntegrityVerificationResultDto')
          ),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },

    // 9. Users & assignments
    '/users/options': {
      get: {
        tags: ['9. Users & Assignments'],
        summary: '[Auth Guard] Dropdown opsi personel aktif (untuk pemilihan PIC Aplikasi, Team Leader, Manager, atau VP)',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'function_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'role_code', in: 'query', schema: { type: 'string', example: 'ROLE_DEVELOPER' } }
        ],
        responses: {
          200: okResponse('Opsi daftar pengguna berhasil diambil.', arrayOfRef('UserOptionItemDto')),
          401: commonErrorResponses[401]
        }
      }
    },
    '/users': {
      get: {
        tags: ['9. Users & Assignments'],
        summary: '[Izin: USER_VIEW] Daftar seluruh pengguna dengan filter status, role, divisi & ringkasan aktif/non-aktif',
        parameters: [
          ...paginationQueryParams,
          { name: 'role_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'function_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'NON_ACTIVE'] } },
          { name: 'is_active', in: 'query', schema: { type: 'boolean' } }
        ],
        responses: {
          200: okResponse('Daftar akun pengguna berhasil diambil.', arrayOfRef('UserItemDto'), true),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['9. Users & Assignments'],
        summary: '[Izin: USER_CREATE] Buat akun pengguna baru (otomatis berstatus ACTIVE)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('CreateUserRequest') } }
        },
        responses: {
          201: okResponse('Akun pengguna baru berhasil dibuat.', refSchema('UserItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },
    '/users/{userId}': {
      get: {
        tags: ['9. Users & Assignments'],
        summary: '[Izin: USER_VIEW] Detail Akun Pengguna beserta daftar penugasan proyek dan aplikasinya',
        parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Detail akun pengguna berhasil diambil.', refSchema('UserItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      },
      put: {
        tags: ['9. Users & Assignments'],
        summary: '[Izin: USER_UPDATE] Edit Pengguna (Termasuk mengubah status ACTIVE / INACTIVE / NON_ACTIVE)',
        parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('UpdateUserRequest') } }
        },
        responses: {
          200: okResponse('Data akun pengguna berhasil diperbarui.', refSchema('UserItemDto')),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      },
      delete: {
        tags: ['9. Users & Assignments'],
        summary: '[Izin: USER_DELETE] Hapus Akun Pengguna (Otomatis soft-deactivation jika memiliki histori transaksi)',
        parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Operasi penghapusan/penonaktifan akun pengguna berhasil.', { type: 'object', nullable: true }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/users/{userId}/applications': {
      post: {
        tags: ['9. Users & Assignments'],
        summary: '[Izin: USER_UPDATE] Sinkronisasi daftar aplikasi yang ditugaskan kepada pengguna',
        parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('SyncUserApplicationsRequest') } }
        },
        responses: {
          200: okResponse('Penugasan aplikasi pengguna berhasil diperbarui.', {
            type: 'object',
            properties: {
              user_id: { type: 'string', format: 'uuid' },
              total_applications: { type: 'integer', example: 2 },
              applications: { type: 'array', items: { type: 'object' } }
            }
          }),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },

    // 10. Dynamic roles & PBAC
    '/roles/permissions': {
      get: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_VIEW] Katalog Master 44 Granular Permissions yang dikelompokkan per Modul',
        responses: {
          200: okResponse('Katalog master hak akses (permissions) berhasil diambil.', refSchema('PermissionsCatalogDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      }
    },
    '/roles': {
      get: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_VIEW] Daftar seluruh Role beserta daftar kode permission masing-masing',
        responses: {
          200: okResponse('Daftar peran (roles) dan hak akses berhasil diambil.', arrayOfRef('RoleItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      },
      post: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_CREATE] Buat Role Dinamis Baru (Contoh: ROLE_INTERN / Anak Magang) beserta hak aksesnya',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('CreateRoleRequest') } }
        },
        responses: {
          201: okResponse('Peran baru berhasil dibuat dan PermissionCache telah diperbarui.', refSchema('RoleItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          422: commonErrorResponses[422]
        }
      }
    },
    '/roles/{roleId}': {
      get: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_VIEW] Detail Role beserta daftar permissions yang dimiliki',
        parameters: [{ name: 'roleId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Detail peran (role) berhasil diambil.', refSchema('RoleItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      },
      put: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_UPDATE] Perbarui Profil Role & Matriks Permissions Sekaligus (Unified All-in-One)',
        description: 'Mendukung pembaruan nama role, deskripsi, dan/atau matriks permissions (permission_codes) sekaligus secara atomik dalam 1 request.',
        parameters: [{ name: 'roleId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('UpdateRoleRequest') } }
        },
        responses: {
          200: okResponse('Data peran berhasil diperbarui.', refSchema('RoleItemDto')),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      },
      delete: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_DELETE] Hapus Role Dinamis (Role inti sistem dan role yang masih dipakai user tidak dapat dihapus)',
        parameters: [{ name: 'roleId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Peran berhasil dihapus.', { type: 'object', nullable: true, example: null }),
          400: commonErrorResponses[400],
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404]
        }
      }
    },
    '/roles/{roleId}/permissions': {
      put: {
        tags: ['10. Dynamic Roles & PBAC'],
        summary: '[Izin: ROLE_UPDATE_PERMISSIONS] Perbarui matriks hak akses Role & sinkronkan langsung ke PermissionCache (0ms)',
        parameters: [{ name: 'roleId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: refSchema('UpdateRolePermissionsRequest') } }
        },
        responses: {
          200: okResponse(
            'Hak akses peran berhasil diperbarui secara dinamis dan disinkronkan ke memori (PermissionCache).',
            refSchema('RoleItemDto')
          ),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    },
    '/ai/chat': {
      post: {
        tags: ['11. AI Knowledge Assistant (RAG)'],
        summary: 'Kirim pertanyaan ke AI Knowledge Assistant (SSE Streaming + Numbered Citations [1], [2])',
        description:
          'Mengeksekusi pencarian vektor Hybrid RAG di LanceDB yang difilter ketat sesuai cakupan akses aplikasi pengguna (`ResourceScopeHelper`), lalu mengalirkan jawaban via Server-Sent Events (`text/event-stream`). Untuk pertanyaan seputar RBAC / hak akses, sistem menyuntikkan matriks `roles` & `role_permissions` secara real-time dari database (bypass cache).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: {
                  message: {
                    type: 'string',
                    minLength: 2,
                    maxLength: 500,
                    example: 'Siapa PIC aplikasi ini dan teknologi database apa yang digunakan?'
                  },
                  history: {
                    type: 'array',
                    maxItems: 6,
                    items: {
                      type: 'object',
                      required: ['role', 'content'],
                      properties: {
                        role: { type: 'string', enum: ['user', 'assistant'], example: 'user' },
                        content: { type: 'string', example: 'Jelaskan aplikasi KMS Core API' }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description:
              'Aliran event SSE (`sources`, `chunk`, `done`, `error`). Mendukung dokumentasi teknis aplikasi berstatus Published, panduan fitur platform KMS (`PLATFORM_GUIDE`), serta sapaan percakapan ringan.',
            content: {
              'text/event-stream': {
                schema: {
                  type: 'string',
                  example:
                    'data: {"type":"sources","citations":[{"index":1,"reference_type":"SECTION","application_name":"KMS Core API","section_tab":"tech_stacks","label":"KMS Core API v1.0.0 — 7. Tech Stacks"}]}\n\ndata: {"type":"chunk","text":"Berdasarkan dokumentasi [1]..."}\n\ndata: {"type":"done","used_indices":[1]}\n\n'
                }
              }
            }
          },
          401: commonErrorResponses[401],
          422: commonErrorResponses[422],
          429: commonErrorResponses[429]
        }
      }
    },
    '/ai/reindex': {
      post: {
        tags: ['11. AI Knowledge Assistant (RAG)'],
        summary: '[Izin: APPLICATION_UPDATE] Jadwalkan sinkronisasi ulang seluruh versi aplikasi PUBLISHED ke LanceDB',
        responses: {
          200: okResponse('Sinkronisasi AI berhasil dijadwalkan.', {
            type: 'object',
            properties: {
              enqueued_count: { type: 'integer', example: 3 },
              version_ids: { type: 'array', items: { type: 'string', format: 'uuid' } },
              queue_length: { type: 'integer', example: 3 }
            }
          }),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403]
        }
      }
    },
    '/ai/reindex/{appId}': {
      post: {
        tags: ['11. AI Knowledge Assistant (RAG)'],
        summary: '[Izin: APPLICATION_UPDATE / Contextual PIC] Jadwalkan sinkronisasi ulang versi PUBLISHED aktif untuk 1 aplikasi',
        parameters: [{ name: 'appId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: okResponse('Sinkronisasi pengetahuan AI untuk aplikasi berhasil dijadwalkan.', {
            type: 'object',
            properties: {
              application_id: { type: 'string', format: 'uuid' },
              application_name: { type: 'string', example: 'KMS Core API' },
              version_id: { type: 'string', format: 'uuid' },
              version_number: { type: 'string', example: '1.0.0' },
              enqueued: { type: 'boolean', example: true }
            }
          }),
          401: commonErrorResponses[401],
          403: commonErrorResponses[403],
          404: commonErrorResponses[404],
          422: commonErrorResponses[422]
        }
      }
    }
  }
};

export default swaggerSpec;
