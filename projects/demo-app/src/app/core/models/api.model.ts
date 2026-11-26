/**
 * Pagination metadata returned by the Rick and Morty API.
 */
export interface ApiInfo {
  readonly count: number;
  readonly pages: number;
  readonly next: string | null;
  readonly prev: string | null;
}

/**
 * Standard envelope returned by the Rick and Morty API for collection queries.
 */
export interface ApiResponse<T> {
  readonly info: ApiInfo;
  readonly results: readonly T[];
}

/**
 * Top-level explorer resource types supported by the application.
 */
export type ResourceType = 'character' | 'episode' | 'location';

/**
 * Query parameter values for character status filtering (lowercase in query string).
 */
export type StatusFilter = 'alive' | 'dead' | 'unknown';

/**
 * Unified query parameters supported by Rick and Morty collection endpoints.
 */
export interface ListQuery {
  readonly name?: string;
  readonly status?: StatusFilter | null;
  readonly page?: number;
}
