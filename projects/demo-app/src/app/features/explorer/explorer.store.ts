import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  catchError,
  debounceTime,
  forkJoin,
  map,
  Observable,
  of,
  retry,
  switchMap,
  tap,
  throwError,
  timer,
} from 'rxjs';
import { RickAndMortyApiService } from '../../core/api/rick-and-morty-api.service';
import { ApiInfo, ListQuery, ResourceType, StatusFilter } from '../../core/models/api.model';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';

const EMPTY_API_INFO: ApiInfo = {
  count: 0,
  pages: 0,
  next: null,
  prev: null,
};

/**
 * Discriminated union representing the loaded dataset in the explorer store.
 */
export type ExplorerData =
  | { readonly resource: 'character'; readonly items: readonly Character[]; readonly info: ApiInfo }
  | { readonly resource: 'episode'; readonly items: readonly Episode[]; readonly info: ApiInfo }
  | { readonly resource: 'location'; readonly items: readonly Location[]; readonly info: ApiInfo };

/**
 * Internal query parameter state consumed by the reactive pipeline.
 */
interface QueryState {
  readonly resource: ResourceType;
  readonly status: StatusFilter | null;
  readonly search: string;
  readonly page: number;
  readonly retryTick: number;
}

/**
 * Discriminated union of fetch outcomes inside switchMap to guarantee zero type-casts.
 */
type FetchResult =
  | {
    readonly kind: 'success';
    readonly resource: 'character';
    readonly items: readonly Character[];
    readonly info: ApiInfo;
  }
  | {
    readonly kind: 'success';
    readonly resource: 'episode';
    readonly items: readonly Episode[];
    readonly info: ApiInfo;
  }
  | {
    readonly kind: 'success';
    readonly resource: 'location';
    readonly items: readonly Location[];
    readonly info: ApiInfo;
  }
  | {
    readonly kind: 'empty';
    readonly resource: ResourceType;
  }
  | {
    readonly kind: 'error';
    readonly resource: ResourceType;
    readonly message: string;
  };

/**
 * Feature state management store for the Rick and Morty Explorer.
 *
 * Scoping Decision:
 * Decorated with @Injectable() without { providedIn: 'root' }.
 * Provided within the `providers` of `ExplorerComponent` (or testing module) to tie
 * its lifecycle to the component view. When the user navigates away, the store,
 * its signals, and takeUntilDestroyed() are garbage-collected cleanly, preventing
 * state leaks and stale filters across route transitions.
 */
@Injectable()
export class ExplorerStore {
  private readonly api = inject(RickAndMortyApiService);

  // Private writable signals
  private readonly _resource = signal<ResourceType>('character');
  private readonly _statusFilter = signal<StatusFilter | null>(null);
  private readonly _searchInput = signal<string>('');
  private readonly _searchQuery = signal<string>('');
  private readonly _page = signal<number>(1);
  private readonly _retryTick = signal<number>(0);
  private readonly _data = signal<ExplorerData>({
    resource: 'character',
    items: [],
    info: EMPTY_API_INFO,
  });
  private readonly _loading = signal<boolean>(true);
  private readonly _error = signal<string | null>(null);
  private readonly _deletedByResource = signal<Record<ResourceType, ReadonlySet<number>>>({
    character: new Set<number>(),
    episode: new Set<number>(),
    location: new Set<number>(),
  });
  private readonly _counts = signal<Record<ResourceType, number | null>>({
    character: null,
    episode: null,
    location: null,
  });

  /** Active resource selected in the explorer. */
  readonly resource = this._resource.asReadonly();

  /** Active character status filter, or null when the filter is cleared. */
  readonly statusFilter = this._statusFilter.asReadonly();

  /** Raw search text entered by the user before debouncing. */
  readonly searchInput = this._searchInput.asReadonly();

  /** Confirmed search text that drives API requests after debouncing. */
  readonly searchQuery = this._searchQuery.asReadonly();

  /** Current page requested from the API. */
  readonly page = this._page.asReadonly();

  /** Latest loaded dataset together with the API pagination metadata. */
  readonly data = this._data.asReadonly();

  /** True while a fetch request is in flight. */
  readonly loading = this._loading.asReadonly();

  /** Spanish error message for the latest failed request, or null. */
  readonly error = this._error.asReadonly();

  /** Global API item counts keyed by resource, or null while not loaded. */
  readonly counts = this._counts.asReadonly();

  /** Characters visible after locally deleted IDs are removed. */
  readonly characters = computed<readonly Character[]>(() => {
    const d = this._data();
    const deleted = this._deletedByResource().character;
    return d.resource === 'character'
      ? d.items.filter((item) => !deleted.has(item.id))
      : [];
  });

  /** Episodes visible after locally deleted IDs are removed. */
  readonly episodes = computed<readonly Episode[]>(() => {
    const d = this._data();
    const deleted = this._deletedByResource().episode;
    return d.resource === 'episode'
      ? d.items.filter((item) => !deleted.has(item.id))
      : [];
  });

  /** Locations visible after locally deleted IDs are removed. */
  readonly locations = computed<readonly Location[]>(() => {
    const d = this._data();
    const deleted = this._deletedByResource().location;
    return d.resource === 'location'
      ? d.items.filter((item) => !deleted.has(item.id))
      : [];
  });

  /** Number of pages reported by the latest API response. */
  readonly totalPages = computed<number>(() => this._data().info.pages);

  /** Number of items reported by the latest API response. */
  readonly totalCount = computed<number>(() => this._data().info.count);

  /** Count of locally deleted records for the active resource. */
  readonly hiddenCount = computed<number>(() => this._deletedByResource()[this._resource()].size);

  /** True when the status filter applies to the active resource. */
  readonly statusFilterEnabled = computed<boolean>(
    () => this._resource() === 'character',
  );

  /** True when the current request succeeded but returned no visible records. */
  readonly isEmpty = computed<boolean>(() => {
    if (this._loading() || this._error() !== null) {
      return false;
    }
    const res = this._resource();
    if (res === 'character') return this.characters().length === 0;
    if (res === 'episode') return this.episodes().length === 0;
    return this.locations().length === 0;
  });

  private readonly query = computed<QueryState>(() => ({
    resource: this._resource(),
    status: this._resource() === 'character' ? this._statusFilter() : null,
    search: this._searchQuery(),
    page: this._page(),
    retryTick: this._retryTick(),
  }));

  /** Starts the debounced search stream, the reactive fetch pipeline, and the global count requests. */
  constructor() {
    // Debounced search input stream (400ms)
    toObservable(this._searchInput)
      .pipe(
        debounceTime(400),
        takeUntilDestroyed(),
      )
      .subscribe((debounced) => {
        if (this._searchQuery() !== debounced) {
          this._page.set(1);
          this._searchQuery.set(debounced);
        }
      });

    // Reactive pipeline for data fetching (MUTATION 2: mergeMap en vez de switchMap)
    toObservable(this.query)
      .pipe(
        tap((q) => {
          this._loading.set(true);
          this._error.set(null);
          if (this._data().resource !== q.resource) {
            this.resetDataForResource(q.resource);
          } else {
            this._data.update((prev) => ({ ...prev, items: [] }));
          }
        }),
        switchMap((q) => this.fetchByQuery(q)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        // Loading is turned off upon receiving the result (NOT in finalize)
        this._loading.set(false);

        if (result.kind === 'success') {
          this._error.set(null);
          if (result.resource === 'character') {
            this._data.set({ resource: 'character', items: result.items, info: result.info });
          } else if (result.resource === 'episode') {
            this._data.set({ resource: 'episode', items: result.items, info: result.info });
          } else {
            this._data.set({ resource: 'location', items: result.items, info: result.info });
          }
        } else if (result.kind === 'empty') {
          this._error.set(null);
          this.resetDataForResource(result.resource);
        } else if (result.kind === 'error') {
          this._error.set(result.message);
          this.resetDataForResource(result.resource);
        }
      });

    this.initGlobalCounts();
  }

  private initGlobalCounts(): void {
    forkJoin({
      episode: this.withTransientRetry(this.api.getEpisodes()).pipe(
        map((res) => res.info.count),
        catchError(() => of(null)),
      ),
      location: this.withTransientRetry(this.api.getLocations()).pipe(
        map((res) => res.info.count),
        catchError(() => of(null)),
      ),
    })
      .pipe(takeUntilDestroyed())
      .subscribe(({ episode, location }) => {
        this._counts.update((prev) => ({
          ...prev,
          episode,
          location,
        }));
      });
  }

  /**
   * Switches the active resource. When changing resources, sets the new resource,
   * resets statusFilter to null, and synchronously resets searchInput and searchQuery
   * so no pending debounced term survives.
   *
   * @param newResource Resource type to activate.
   */
  selectResource(newResource: ResourceType): void {
    if (this._resource() !== newResource) {
      this._resource.set(newResource);
      this._statusFilter.set(null);
      this._searchInput.set('');
      this._searchQuery.set('');
      this._page.set(1);
    }
  }

  /**
   * Updates the search input query. Emits immediately to searchInput signal,
   * which triggers the 400ms debounced searchQuery pipeline.
   *
   * @param term Raw text entered in the search field.
   */
  setSearch(term: string): void {
    this._searchInput.set(term);
  }

  /**
   * Changes the status filter for characters. Ignored if active resource is not 'character'.
   * Synchronously resets page to 1 in the same tick so exactly one request is triggered.
   *
   * @param newStatus Status filter to apply, or null to clear it.
   */
  selectStatus(newStatus: StatusFilter | null): void {
    if (this._resource() === 'character') {
      if (this._statusFilter() !== newStatus) {
        this._statusFilter.set(newStatus);
        this._page.set(1);
      }
    }
  }

  /**
   * Navigates to a specific page within the valid range [1, totalPages].
   * Out-of-bounds page requests leave state unchanged and issue no network call.
   *
   * @param targetPage Page number to activate.
   */
  goToPage(targetPage: number): void {
    const total = this.totalPages();
    if (total > 0 && targetPage >= 1 && targetPage <= total && targetPage !== this._page()) {
      this._page.set(targetPage);
    }
  }

  /**
   * Navigates to the next page if currently below totalPages.
   */
  nextPage(): void {
    this.goToPage(this._page() + 1);
  }

  /**
   * Navigates to the previous page if currently above page 1.
   */
  prevPage(): void {
    this.goToPage(this._page() - 1);
  }

  /**
   * Repeats the current query once by incrementing the retry counter.
   *
   * Transient HTTP failures (status 0, 429 or 5xx) are retried automatically
   * at most twice with 800ms and 1600ms waits before the error is exposed.
   */
  retry(): void {
    this._retryTick.update((tick) => tick + 1);
  }

  /**
   * Removes an item locally from in-memory state without performing API mutation.
   * Tracks the ID per resource so it can be restored via restoreLocally().
   *
   * @param id The entity ID to remove.
   */
  removeLocally(id: number): void {
    const res = this._resource();
    this._deletedByResource.update((prev) => {
      const nextSet = new Set(prev[res]);
      nextSet.add(id);
      return { ...prev, [res]: nextSet };
    });
  }

  /**
   * Restores a previously locally-removed item for the given resource.
   *
   * @param resource Resource type to restore the item in.
   * @param id The entity ID to restore.
   */
  restoreLocally(resource: ResourceType, id: number): void {
    this._deletedByResource.update((prev) => {
      if (!prev[resource].has(id)) {
        return prev;
      }
      const nextSet = new Set(prev[resource]);
      nextSet.delete(id);
      return { ...prev, [resource]: nextSet };
    });
  }

  private resetDataForResource(res: ResourceType): void {
    if (res === 'character') {
      this._data.set({ resource: 'character', items: [], info: EMPTY_API_INFO });
    } else if (res === 'episode') {
      this._data.set({ resource: 'episode', items: [], info: EMPTY_API_INFO });
    } else {
      this._data.set({ resource: 'location', items: [], info: EMPTY_API_INFO });
    }
  }

  private withTransientRetry<T>(source: Observable<T>): Observable<T> {
    return source.pipe(
      retry({
        count: 2,
        delay: (error: unknown, retryCount: number) =>
          this.isTransientHttpError(error)
            ? timer(800 * 2 ** (retryCount - 1))
            : throwError(() => error),
      }),
    );
  }

  private isTransientHttpError(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse)) {
      return false;
    }
    return error.status === 0 || error.status === 429 || (error.status >= 500 && error.status < 600);
  }

  private fetchByQuery(q: QueryState): Observable<FetchResult> {
    const trimmedSearch = q.search.trim();

    if (q.resource === 'character') {
      const query: ListQuery = {
        ...(q.status !== null ? { status: q.status } : {}),
        ...(trimmedSearch ? { name: trimmedSearch } : {}),
        page: q.page,
      };

      return this.withTransientRetry(this.api.getCharacters(query)).pipe(
        tap((res) => {
          if (q.status === null && trimmedSearch === '' && q.page === 1 && this._counts().character === null) {
            this._counts.update((prev) => ({
              ...prev,
              character: res.info.count,
            }));
          }
        }),
        map((res): FetchResult => {
          if (res.results.length === 0) {
            return { kind: 'empty', resource: 'character' };
          }
          return {
            kind: 'success',
            resource: 'character',
            items: res.results,
            info: res.info,
          };
        }),
        catchError((err: unknown): Observable<FetchResult> =>
          of({
            kind: 'error',
            resource: 'character',
            message: this.mapErrorMessage(err),
          }),
        ),
      );
    }

    const query: ListQuery = {
      ...(trimmedSearch ? { name: trimmedSearch } : {}),
      page: q.page,
    };

    if (q.resource === 'episode') {
      return this.withTransientRetry(this.api.getEpisodes(query)).pipe(
        map((res): FetchResult => {
          if (res.results.length === 0) {
            return { kind: 'empty', resource: 'episode' };
          }
          return {
            kind: 'success',
            resource: 'episode',
            items: res.results,
            info: res.info,
          };
        }),
        catchError((err: unknown): Observable<FetchResult> =>
          of({
            kind: 'error',
            resource: 'episode',
            message: this.mapErrorMessage(err),
          }),
        ),
      );
    }

    return this.withTransientRetry(this.api.getLocations(query)).pipe(
      map((res): FetchResult => {
        if (res.results.length === 0) {
          return { kind: 'empty', resource: 'location' };
        }
        return {
          kind: 'success',
          resource: 'location',
          items: res.results,
          info: res.info,
        };
      }),
      catchError((err: unknown): Observable<FetchResult> =>
        of({
          kind: 'error',
          resource: 'location',
          message: this.mapErrorMessage(err),
        }),
      ),
    );
  }

  private mapErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'No se pudo contactar con la API. Revise su conexión o intente de nuevo en unos segundos.';
      }
      if (err.status === 429) {
        return 'Se alcanzó el límite de peticiones de la API (429). Espere unos segundos e intente de nuevo.';
      }
      if (err.status >= 500 && err.status < 600) {
        return `Error del servidor (${err.status}). Por favor intente más tarde.`;
      }
      if (err.status === 404) {
        return 'El recurso solicitado no fue encontrado (404).';
      }
      return `Error de comunicación (${err.status}): ${err.message}`;
    }
    return 'Ocurrió un error inesperado al procesar la solicitud.';
  }
}
