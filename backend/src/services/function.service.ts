import { Prisma } from '@prisma/client';
import { prisma } from '@/config/database';
import { AppError, assertFound } from '@/utils/app-error';
import { PaginationParams, buildPaginationMeta } from '@/utils/pagination';
import { ProjectMapper } from '@/mappers';
import { UserSession } from '@/middlewares/auth.middleware';
import { ResourceScopeHelper } from '@/utils/resource-scope';
import { CreateFunctionInput, UpdateFunctionInput } from '@/validations/function.validation';

export class FunctionService {
  static async listFunctions(pagination: PaginationParams) {
    const where: Prisma.functionsWhereInput = pagination.search
      ? {
          OR: [
            { name: { contains: pagination.search } },
            { description: { contains: pagination.search } }
          ]
        }
      : {};

    const [rows, total] = await Promise.all([
      prisma.functions.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        include: {
          _count: { select: { projects: true, users: true } }
        }
      }),
      prisma.functions.count({ where })
    ]);

    return {
      items: rows.map((row) => ProjectMapper.toFunctionDto(row)),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit)
    };
  }

  static async getFunctionById(id: string, user?: UserSession) {
    const item = await prisma.functions.findUnique({
      where: { id },
      include: {
        _count: { select: { projects: true, users: true } },
        projects: {
          where: user ? ResourceScopeHelper.buildProjectScopeWhere(user) : undefined,
          select: {
            id: true,
            project_name: true,
            description: true,
            image_url: true,
            created_at: true
          }
        }
      }
    });

    assertFound(item, 'FUNCTION_NOT_FOUND', 'Divisi tidak ditemukan.');

    return {
      ...ProjectMapper.toFunctionDto(item),
      projects: item.projects
    };
  }

  static async createFunction(input: CreateFunctionInput) {
    const existing = await prisma.functions.findUnique({
      where: { name: input.name }
    });

    if (existing) {
      throw AppError.conflict('FUNCTION_ALREADY_EXISTS', `Divisi dengan nama '${input.name}' sudah terdaftar.`);
    }

    const created = await prisma.functions.create({
      data: {
        name: input.name,
        description: input.description ?? null
      },
      include: {
        _count: { select: { projects: true, users: true } }
      }
    });

    return ProjectMapper.toFunctionDto(created);
  }

  static async updateFunction(id: string, input: UpdateFunctionInput) {
    const existing = await prisma.functions.findUnique({ where: { id } });
    assertFound(existing, 'FUNCTION_NOT_FOUND', 'Divisi tidak ditemukan.');

    if (input.name && input.name !== existing.name) {
      const duplicate = await prisma.functions.findUnique({
        where: { name: input.name }
      });
      if (duplicate) {
        throw AppError.conflict('FUNCTION_ALREADY_EXISTS', `Divisi dengan nama '${input.name}' sudah terdaftar.`);
      }
    }

    const updated = await prisma.functions.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {})
      },
      include: {
        _count: { select: { projects: true, users: true } }
      }
    });

    return ProjectMapper.toFunctionDto(updated);
  }

  static async deleteFunction(id: string) {
    const existing = await prisma.functions.findUnique({
      where: { id },
      include: {
        _count: { select: { projects: true, users: true } }
      }
    });

    assertFound(existing, 'FUNCTION_NOT_FOUND', 'Divisi tidak ditemukan.');

    if (existing._count.projects > 0 || existing._count.users > 0) {
      throw AppError.badRequest(
        'FUNCTION_HAS_DEPENDENCIES',
        `Divisi '${existing.name}' tidak dapat dihapus karena masih menaungi ${existing._count.projects} proyek dan ${existing._count.users} pengguna.`
      );
    }

    await prisma.functions.delete({ where: { id } });
    return null;
  }
}

export default FunctionService;
