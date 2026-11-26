import { idFromUrl } from './resource-id';

describe('idFromUrl', () => {
  it('returns the last numeric segment from a valid API URL', () => {
    expect(idFromUrl('https://rickandmortyapi.com/api/episode/25')).toBe('25');
  });

  it('ignores a trailing slash', () => {
    expect(idFromUrl('https://rickandmortyapi.com/api/character/12/')).toBe('12');
  });

  it('returns null for an empty URL', () => {
    expect(idFromUrl('')).toBeNull();
  });

  it('returns null when the URL has no numeric segment', () => {
    expect(idFromUrl('https://rickandmortyapi.com/api/episode')).toBeNull();
  });
});
