export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  take: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  search?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export function parsePaginationParams(
  query: Record<string, any>,
  defaultSortBy = 'created_at',
  allowedSortFields?: readonly string[]
): PaginationParams {
  const page = Math.max(1, parseInt(query.page as string, 10) || 1);
  const rawLimit = parseInt(query.limit as string, 10) || 10;
  // Enforce safe boundary: Minimum 1, Maximum 100 items per page
  const limit = Math.min(100, Math.max(1, rawLimit));

  const skip = (page - 1) * limit;
  const take = limit;
  const rawSortBy =
    typeof query.sortBy === 'string' && query.sortBy.trim().length > 0
      ? query.sortBy.trim()
      : defaultSortBy;
  const sortBy =
    allowedSortFields && !allowedSortFields.includes(rawSortBy)
      ? defaultSortBy
      : rawSortBy;
  const sortOrder = (query.sortOrder as string)?.toLowerCase() === 'asc' ? 'asc' : 'desc';
  const search = typeof query.search === 'string' && query.search.trim().length > 0
    ? query.search.trim()
    : undefined;

  return { page, limit, skip, take, sortBy, sortOrder, search };
}

export function buildPaginationMeta(totalItems: number, page: number, limit: number): PaginationMeta {
  const total_pages = Math.ceil(totalItems / limit) || 1;
  return {
    page,
    limit,
    total_items: totalItems,
    total_pages,
    has_next: page < total_pages,
    has_prev: page > 1
  };
}
