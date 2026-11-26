/**
 * Extracts the trailing numeric identifier from a Rick and Morty API URL.
 *
 * @param url URL string to inspect.
 * @returns Last numeric path segment, or null when no numeric segment exists.
 */
export function idFromUrl(url: string): string | null {
  const segments = url.split('/').filter((segment) => segment !== '');
  const last = segments[segments.length - 1];
  return last !== undefined && /^\d+$/.test(last) ? last : null;
}
