import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, of, throwError } from 'rxjs';
import { ApiResponse, StatusFilter } from '../models/api.model';
import { Character } from '../models/character.model';
import { Episode } from '../models/episode.model';
import { Location } from '../models/location.model';
import { API_BASE_URL } from './api.config';

/**
 * Type guard to safely check if an unknown value is a non-null object record.
 */
function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null;
}

/**
 * Type guard to safely identify the exact Rick and Morty 404 empty response:
 * { "error": "There is nothing here" }
 * Guarantees zero type-casts and zero unsafe type conversions.
 */
function isNothingHereError(
  errorBody: unknown,
): errorBody is { readonly error: 'There is nothing here' } {
  return (
    isRecord(errorBody) &&
    'error' in errorBody &&
    errorBody['error'] === 'There is nothing here'
  );
}

/**
 * Empty response template returned when the API responds with 404 "There is nothing here".
 */
function createEmptyApiResponse<T>(): ApiResponse<T> {
  return {
    info: {
      count: 0,
      pages: 0,
      next: null,
      prev: null,
    },
    results: [],
  };
}

/**
 * Angular Service responsible for fetching Rick and Morty API entities.
 * Decouples network communication and transforms expected 404 empty sets into empty responses.
 */
@Injectable({
  providedIn: 'root',
})
export class RickAndMortyApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /**
   * Fetches characters, optionally filtering by status.
   *
   * @param status Status filter in lowercase ('alive' | 'dead' | 'unknown') or null.
   */
  getCharacters(status: StatusFilter | null): Observable<ApiResponse<Character>> {
    let params = new HttpParams();
    if (status !== null) {
      params = params.set('status', status);
    }

    return this.http
      .get<ApiResponse<Character>>(`${this.baseUrl}/character`, { params })
      .pipe(catchError((err: unknown) => this.handleError<Character>(err)));
  }

  /**
   * Fetches episodes without status filter (API ignores status on episodes).
   */
  getEpisodes(): Observable<ApiResponse<Episode>> {
    return this.http
      .get<ApiResponse<Episode>>(`${this.baseUrl}/episode`)
      .pipe(catchError((err: unknown) => this.handleError<Episode>(err)));
  }

  /**
   * Fetches locations without status filter (API ignores status on locations).
   */
  getLocations(): Observable<ApiResponse<Location>> {
    return this.http
      .get<ApiResponse<Location>>(`${this.baseUrl}/location`)
      .pipe(catchError((err: unknown) => this.handleError<Location>(err)));
  }

  /**
   * Translates exact 404 "There is nothing here" responses into empty ApiResponse envelopes.
   * Propagates all other HTTP or network failures (status 0, 5xx, generic 404) as errors.
   */
  private handleError<T>(err: unknown): Observable<ApiResponse<T>> {
    if (
      err instanceof HttpErrorResponse &&
      err.status === 404 &&
      isNothingHereError(err.error)
    ) {
      return of(createEmptyApiResponse<T>());
    }

    return throwError(() => err);
  }
}
