/**
 * Shared response shape helpers.
 * Keep every API response inside the same envelope so clients can trust the shape.
 */

export function ok<T>(data: T) {
  return { success: true as const, data };
}

export function err(message: string, details?: unknown) {
  return { success: false as const, error: message, details };
}

export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  limit: number
) {
  return ok({
    items,
    total,
    page,
    limit,
    hasNextPage: page * limit < total,
  });
}
