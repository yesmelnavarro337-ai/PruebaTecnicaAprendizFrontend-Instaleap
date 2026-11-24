import { InjectionToken } from '@angular/core';

/**
 * Base URL for Rick and Morty API requests.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => 'https://rickandmortyapi.com/api',
});
