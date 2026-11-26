import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { RickAndMortyApiService } from '../../core/api/rick-and-morty-api.service';
import { ApiResponse, StatusFilter } from '../../core/models/api.model';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';
import { ExplorerStore } from './explorer.store';

describe('ExplorerStore', () => {
  let store: ExplorerStore;
  let mockApiService: {
    getCharacters: ReturnType<typeof vi.fn>;
    getEpisodes: ReturnType<typeof vi.fn>;
    getLocations: ReturnType<typeof vi.fn>;
  };

  const mockCharacters: ApiResponse<Character> = {
    info: { count: 1, pages: 1, next: null, prev: null },
    results: [
      {
        id: 1,
        name: 'Rick Sanchez',
        status: 'Alive',
        species: 'Human',
        type: '',
        gender: 'Male',
        origin: { name: 'Earth', url: '' },
        location: { name: 'Earth', url: '' },
        image: '',
        episode: [],
        url: '',
        created: '',
      },
    ],
  };

  const mockEpisodes: ApiResponse<Episode> = {
    info: { count: 1, pages: 1, next: null, prev: null },
    results: [
      {
        id: 1,
        name: 'Pilot',
        air_date: 'Dec 2, 2013',
        episode: 'S01E01',
        characters: [],
        url: '',
        created: '',
      },
    ],
  };

  const mockLocations: ApiResponse<Location> = {
    info: { count: 1, pages: 1, next: null, prev: null },
    results: [
      {
        id: 1,
        name: 'Earth (C-137)',
        type: 'Planet',
        dimension: 'Dimension C-137',
        residents: [],
        url: '',
        created: '',
      },
    ],
  };

  const exhaustTransientRetries = (): void => {
    vi.advanceTimersByTime(800);
    vi.advanceTimersByTime(1600);
    TestBed.flushEffects();
  };

  beforeEach(() => {
    mockApiService = {
      getCharacters: vi.fn().mockReturnValue(of(mockCharacters)),
      getEpisodes: vi.fn().mockReturnValue(of(mockEpisodes)),
      getLocations: vi.fn().mockReturnValue(of(mockLocations)),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: RickAndMortyApiService, useValue: mockApiService },
        ExplorerStore,
      ],
    });

    store = TestBed.inject(ExplorerStore);
  });

  it('initializes with loading as true and isEmpty as false before the first effects flush', () => {
    expect(store.loading()).toBe(true);
    expect(store.isEmpty()).toBe(false);
  });

  it('triggers initial fetch for characters on construction', () => {
    TestBed.flushEffects();

    expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);
    expect(mockApiService.getCharacters).toHaveBeenCalledWith({ page: 1 });

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.resource()).toBe('character');
    expect(store.characters().length).toBe(1);
    expect(store.characters()[0].name).toBe('Rick Sanchez');
    expect(store.episodes().length).toBe(0);
    expect(store.locations().length).toBe(0);
    expect(store.isEmpty()).toBe(false);
  });

  it('changes resource: exactly 1 request and resets statusFilter to null in the same tick', () => {
    TestBed.flushEffects();
    expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);

    // Set filter first
    store.selectStatus('alive');
    TestBed.flushEffects();
    expect(mockApiService.getCharacters).toHaveBeenCalledTimes(2);
    expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: 'alive', page: 1 });
    expect(store.statusFilter()).toBe('alive');

    // Switch to episode
    store.selectResource('episode');
    expect(store.resource()).toBe('episode');
    expect(store.statusFilter()).toBeNull(); // Reset in the same tick

    TestBed.flushEffects();
    // 1 from init counts + 1 from resource selection
    expect(mockApiService.getEpisodes).toHaveBeenCalledTimes(2);

    expect(store.episodes().length).toBe(1);
    expect(store.characters().length).toBe(0);
    expect(store.statusFilterEnabled()).toBe(false);
  });

  it('requests location without status parameter', () => {
    TestBed.flushEffects();
    store.selectResource('location');
    TestBed.flushEffects();

    // 1 from init counts + 1 from resource selection
    expect(mockApiService.getLocations).toHaveBeenCalledTimes(2);
    expect(store.locations().length).toBe(1);
    expect(store.locations()[0].name).toBe('Earth (C-137)');
  });

  it('changes status filter: triggers 1 request with status param', () => {
    TestBed.flushEffects();
    store.selectStatus('dead');
    TestBed.flushEffects();

    expect(mockApiService.getCharacters).toHaveBeenCalledTimes(2);
    expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: 'dead', page: 1 });
    expect(store.statusFilter()).toBe('dead');
  });

  it('ignores selectStatus when current resource is not character (does NOT make request)', () => {
    TestBed.flushEffects();
    store.selectResource('episode');
    TestBed.flushEffects();
    mockApiService.getCharacters.mockClear();

    // Try setting status on episode
    store.selectStatus('alive');
    TestBed.flushEffects();

    // No character requests dispatched
    expect(mockApiService.getCharacters).not.toHaveBeenCalled();
    expect(store.statusFilter()).toBeNull();
  });

  it('does NOT make a new request when selecting the same resource', () => {
    TestBed.flushEffects();
    expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);

    // Re-select character
    store.selectResource('character');
    TestBed.flushEffects();

    expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);
  });

  it('race condition: switching resources quickly cancels earlier request and preserves latest response', () => {
    let episodeCancelled = false;
    const episodeSubject = new Subject<ApiResponse<Episode>>();
    mockApiService.getEpisodes.mockReturnValue(
      new Observable<ApiResponse<Episode>>((subscriber) => {
        const sub = episodeSubject.subscribe(subscriber);
        return () => {
          episodeCancelled = true;
          sub.unsubscribe();
        };
      }),
    );

    TestBed.flushEffects(); // initial character request completes

    // Switch to episode
    store.selectResource('episode');
    TestBed.flushEffects();
    // 1 from init counts + 1 from selectResource
    expect(mockApiService.getEpisodes).toHaveBeenCalledTimes(2);
    expect(episodeCancelled).toBe(false);

    // Switch quickly to location before episode emits
    store.selectResource('location');
    TestBed.flushEffects();

    // Episode subscription was cancelled by switchMap
    expect(episodeCancelled).toBe(true);

    expect(store.resource()).toBe('location');
    expect(store.locations().length).toBe(1);
    expect(store.episodes().length).toBe(0);
    expect(store.loading()).toBe(false);
  });

  it('loading is true during request and becomes false when finished (without finalize)', () => {
    const characterSubject = new Subject<ApiResponse<Character>>();
    mockApiService.getCharacters.mockReturnValue(characterSubject.asObservable());

    // Create a new store instance with pending subject
    const pendingStore = TestBed.runInInjectionContext(() => new ExplorerStore());
    TestBed.flushEffects();

    expect(pendingStore.loading()).toBe(true);

    characterSubject.next(mockCharacters);
    characterSubject.complete();

    expect(pendingStore.loading()).toBe(false);
  });

  it('handles real HTTP error: sets error message in Spanish, empty data, loading false', () => {
    vi.useFakeTimers();
    try {
      mockApiService.getCharacters.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Internal Server Error',
            }),
        ),
      );

      const errorStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();
      exhaustTransientRetries();

      expect(errorStore.loading()).toBe(false);
      expect(errorStore.error()).toContain('Error del servidor (500)');
      expect(errorStore.characters().length).toBe(0);
      expect(errorStore.isEmpty()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports status 0 as an API contact problem without claiming there is no connection', () => {
    vi.useFakeTimers();
    try {
      mockApiService.getCharacters.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
      );

      const errorStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();
      exhaustTransientRetries();

      expect(errorStore.error()).toBe(
        'No se pudo contactar con la API. Revise su conexión o intente de nuevo en unos segundos.',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports status 429 as an API rate limit', () => {
    vi.useFakeTimers();
    try {
      mockApiService.getCharacters.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 429, statusText: 'Too Many Requests' })),
      );

      const errorStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();
      exhaustTransientRetries();

      expect(errorStore.error()).toBe(
        'Se alcanzó el límite de peticiones de la API (429). Espere unos segundos e intente de nuevo.',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('retry() refetches the exact failed query after transient retries without resetting page, search or counts', () => {
    vi.useFakeTimers();
    try {
      const pagedCharacters: ApiResponse<Character> = {
        info: { count: 100, pages: 5, next: null, prev: null },
        results: [mockCharacters.results[0]],
      };
      mockApiService.getCharacters.mockReturnValue(of(pagedCharacters));

      const retryStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      retryStore.selectStatus('alive');
      TestBed.flushEffects();
      retryStore.setSearch('rick');
      TestBed.flushEffects();
      vi.advanceTimersByTime(400);
      TestBed.flushEffects();
      retryStore.goToPage(2);
      TestBed.flushEffects();

      const resourceBefore = retryStore.resource();
      const statusBefore = retryStore.statusFilter();
      const searchInputBefore = retryStore.searchInput();
      const searchQueryBefore = retryStore.searchQuery();
      const pageBefore = retryStore.page();
      const countsBefore = retryStore.counts();
      const callsBeforeError = mockApiService.getCharacters.mock.calls.length;

      mockApiService.getCharacters.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Internal Server Error',
            }),
        ),
      );

      retryStore.retry();
      TestBed.flushEffects();
      exhaustTransientRetries();

      expect(retryStore.error()).toContain('Error del servidor (500)');
      expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBeforeError + 1);
      expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
        status: 'alive',
        name: 'rick',
        page: 2,
      });

      mockApiService.getCharacters.mockReturnValue(of(pagedCharacters));
      retryStore.retry();
      TestBed.flushEffects();

      expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBeforeError + 2);
      expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
        status: 'alive',
        name: 'rick',
        page: 2,
      });
      expect(retryStore.error()).toBeNull();
      expect(retryStore.resource()).toBe(resourceBefore);
      expect(retryStore.statusFilter()).toBe(statusBefore);
      expect(retryStore.searchInput()).toBe(searchInputBefore);
      expect(retryStore.searchQuery()).toBe(searchQueryBefore);
      expect(retryStore.page()).toBe(pageBefore);
      expect(retryStore.counts()).toEqual(countsBefore);
    } finally {
      vi.useRealTimers();
    }
  });

  it('recovers from error: switching resource after HTTP error dispatches a new request and updates state', () => {
    vi.useFakeTimers();
    try {
      mockApiService.getCharacters.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Internal Server Error',
            }),
        ),
      );

      const recoverStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();
      exhaustTransientRetries();

      expect(recoverStore.error()).toContain('Error del servidor (500)');
      expect(recoverStore.characters().length).toBe(0);

      // Switch to episode
      recoverStore.selectResource('episode');
      TestBed.flushEffects();

      // 1 from initial store counts + 1 from recoverStore counts + 1 from selectResource = 3
      expect(mockApiService.getEpisodes).toHaveBeenCalledTimes(3);
      expect(recoverStore.resource()).toBe('episode');
      expect(recoverStore.error()).toBeNull();
      expect(recoverStore.episodes().length).toBe(1);
      expect(recoverStore.episodes()[0].name).toBe('Pilot');
      expect(recoverStore.loading()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles 404 empty response: data empty and error is null', () => {
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: 0, pages: 0, next: null, prev: null },
        results: [],
      }),
    );

    const emptyStore = TestBed.runInInjectionContext(() => new ExplorerStore());
    TestBed.flushEffects();

    expect(emptyStore.loading()).toBe(false);
    expect(emptyStore.error()).toBeNull();
    expect(emptyStore.characters().length).toBe(0);
    expect(emptyStore.isEmpty()).toBe(true);
  });

  it('removeLocally hides item and restoreLocally restores it immutably', () => {
    const localStore = TestBed.runInInjectionContext(() => new ExplorerStore());
    TestBed.flushEffects();

    const before = localStore.characters();
    expect(before.length).toBe(1);

    localStore.removeLocally(1);
    const afterRemove = localStore.characters();
    expect(afterRemove.length).toBe(0);
    expect(afterRemove).not.toBe(before);
    expect(localStore.isEmpty()).toBe(true);

    localStore.restoreLocally('character', 1);
    const afterRestore = localStore.characters();
    expect(afterRestore.length).toBe(1);
    expect(afterRestore[0].name).toBe('Rick Sanchez');
    expect(localStore.isEmpty()).toBe(false);
  });

  it('initializes counts with values from API info.count', () => {
    TestBed.flushEffects();

    expect(store.counts()).toEqual({
      character: 1,
      episode: 1,
      location: 1,
    });
  });

  it('selectResource and selectStatus do not trigger new counts fetches', () => {
    TestBed.flushEffects();

    const episodeCallsBefore = mockApiService.getEpisodes.mock.calls.length;
    const locationCallsBefore = mockApiService.getLocations.mock.calls.length;

    store.selectStatus('alive');
    TestBed.flushEffects();

    // Counts remain stable
    expect(mockApiService.getEpisodes.mock.calls.length).toBe(episodeCallsBefore);
    expect(mockApiService.getLocations.mock.calls.length).toBe(locationCallsBefore);
    expect(store.counts().character).toBe(1);
  });

  it('partial failure in counts fetch leaves failed resource as null without breaking store', () => {
    mockApiService.getLocations.mockReturnValue(
      throwError(() => new Error('Location fetch failed')),
    );

    const partialStore = TestBed.runInInjectionContext(() => new ExplorerStore());
    TestBed.flushEffects();

    expect(partialStore.counts().character).toBe(1);
    expect(partialStore.counts().episode).toBe(1);
    expect(partialStore.counts().location).toBeNull();
    // Main store error is NOT affected by background counts failure
    expect(partialStore.error()).toBeNull();
  });

  describe('Search functionality (Extra 4)', () => {
    it('fast typing "r", "ri", "rick" triggers only 1 HTTP request after 400ms debounce', () => {
      vi.useFakeTimers();
      try {
        TestBed.flushEffects();
        expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);

        store.setSearch('r');
        TestBed.flushEffects();
        vi.advanceTimersByTime(100);

        store.setSearch('ri');
        TestBed.flushEffects();
        vi.advanceTimersByTime(100);

        store.setSearch('rick');
        TestBed.flushEffects();
        vi.advanceTimersByTime(100);

        // After 300ms total from last keystroke, debounce has not elapsed
        expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);

        // Advance remaining 350ms to cross 400ms threshold from last keystroke
        vi.advanceTimersByTime(350);
        TestBed.flushEffects();

        expect(mockApiService.getCharacters).toHaveBeenCalledTimes(2);
        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
          name: 'rick',
          page: 1,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it('race condition: late response from earlier search is discarded by switchMap', () => {
      const rickSubject = new Subject<ApiResponse<Character>>();
      const mortySubject = new Subject<ApiResponse<Character>>();

      mockApiService.getCharacters.mockImplementation((query) => {
        if (query && typeof query === 'object' && query.name === 'rick') {
          return rickSubject.asObservable();
        }
        if (query && typeof query === 'object' && query.name === 'morty') {
          return mortySubject.asObservable();
        }
        return of(mockCharacters);
      });

      vi.useFakeTimers();
      try {
        TestBed.flushEffects();

        // Search rick
        store.setSearch('rick');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        // Search morty
        store.setSearch('morty');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        // Morty response arrives first
        mortySubject.next({
          info: { count: 1, pages: 1, next: null, prev: null },
          results: [{ ...mockCharacters.results[0], name: 'Morty Smith' }],
        });
        mortySubject.complete();
        TestBed.flushEffects();

        // Late rick response arrives after morty (out of order arrival)
        rickSubject.next({
          info: { count: 1, pages: 1, next: null, prev: null },
          results: [{ ...mockCharacters.results[0], name: 'Old Rick' }],
        });
        rickSubject.complete();
        TestBed.flushEffects();

        // Late rick must NOT overwrite morty response
        expect(store.characters().length).toBe(1);
        expect(store.characters()[0].name).toBe('Morty Smith');
      } finally {
        vi.useRealTimers();
      }
    });

    it('switching resource with pending search cancels debounce, leaves input empty, and does not fire old search', () => {
      vi.useFakeTimers();
      try {
        TestBed.flushEffects();
        expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);

        // Type search but switch resource before 400ms
        store.setSearch('pending-term');
        TestBed.flushEffects();
        vi.advanceTimersByTime(200);

        // Switch resource
        store.selectResource('episode');
        TestBed.flushEffects();

        expect(store.searchInput()).toBe('');
        expect(store.searchQuery()).toBe('');

        // Let original timer expire
        vi.advanceTimersByTime(300);
        TestBed.flushEffects();

        // Episodes was requested with empty query, not pending-term
        expect(mockApiService.getEpisodes).toHaveBeenLastCalledWith({ page: 1 });
        expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('name query param is combined with status only in character resource', () => {
      vi.useFakeTimers();
      try {
        TestBed.flushEffects();

        store.selectStatus('alive');
        TestBed.flushEffects();

        store.setSearch('rick');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
          status: 'alive',
          name: 'rick',
          page: 1,
        });

        // Switch to episode and search
        store.selectResource('episode');
        TestBed.flushEffects();

        store.setSearch('pilot');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        expect(mockApiService.getEpisodes).toHaveBeenLastCalledWith({
          name: 'pilot',
          page: 1,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it('trim: whitespace-only search does not send name query param', () => {
      vi.useFakeTimers();
      try {
        TestBed.flushEffects();
        expect(mockApiService.getCharacters).toHaveBeenCalledTimes(1);

        store.setSearch('   ');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
          page: 1,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it('counts().character does NOT change when searching', () => {
      vi.useFakeTimers();
      try {
        TestBed.flushEffects();
        expect(store.counts().character).toBe(1);

        // Mock search response with count 99
        mockApiService.getCharacters.mockReturnValue(
          of({
            info: { count: 99, pages: 5, next: null, prev: null },
            results: [{ ...mockCharacters.results[0], name: 'Filtered Rick' }],
          }),
        );

        store.setSearch('Filtered');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        // counts().character is preserved as 1, not overwritten by 99
        expect(store.counts().character).toBe(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('filtering by status does not populate counts().character when initial fetch had failed', () => {
      mockApiService.getCharacters.mockImplementation((query) => {
        if (query && typeof query === 'object' && query.status === 'alive') {
          return of({
            info: { count: 42, pages: 1, next: null, prev: null },
            results: [mockCharacters.results[0]],
          });
        }
        return throwError(() => new HttpErrorResponse({ status: 500 }));
      });

      const freshStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();
      expect(freshStore.counts().character).toBeNull();

      freshStore.selectStatus('alive');
      TestBed.flushEffects();

      // Because status is 'alive' (filtered), counts().character must NOT be set to 42
      expect(freshStore.counts().character).toBeNull();
    });

    it('searching by name does not populate counts().character when initial fetch had failed', () => {
      vi.useFakeTimers();
      try {
        mockApiService.getCharacters.mockImplementation((query) => {
          if (query && typeof query === 'object' && query.name === 'rick') {
            return of({
              info: { count: 99, pages: 1, next: null, prev: null },
              results: [mockCharacters.results[0]],
            });
          }
          return throwError(() => new HttpErrorResponse({ status: 500 }));
        });

        const freshStore = TestBed.runInInjectionContext(() => new ExplorerStore());
        TestBed.flushEffects();
        expect(freshStore.counts().character).toBeNull();

        freshStore.setSearch('rick');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        // Because search is active ('rick'), counts().character must NOT be set to 99
        expect(freshStore.counts().character).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it('re-typing same term after resource switch triggers a new request (distinctUntilChanged bug)', () => {
      vi.useFakeTimers();
      try {
        TestBed.flushEffects();

        // 1. Search "rick" and confirm
        store.setSearch('rick');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();
        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ name: 'rick', page: 1 });

        // 2. Switch resource (resets searchInput and searchQuery to '' synchronously)
        store.selectResource('episode');
        TestBed.flushEffects();
        // Switch back to character (loads characters without status param)
        store.selectResource('character');
        TestBed.flushEffects();

        expect(store.searchInput()).toBe('');
        expect(store.searchQuery()).toBe('');
        const callsBeforeTypingAgain = mockApiService.getCharacters.mock.calls.length;

        // 3. Type "rick" again
        store.setSearch('rick');
        TestBed.flushEffects();
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        // Should have fired a NEW request with name: 'rick'; with distinctUntilChanged, it would NOT fire
        expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBeforeTypingAgain + 1);
        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ name: 'rick', page: 1 });
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Pagination functionality (Extra 5)', () => {
    it('1) goToPage(2) pide page=2 y totalPages sale de info.pages', () => {
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 40, pages: 2, next: null, prev: null },
          results: [mockCharacters.results[0]],
        }),
      );

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      expect(paginatedStore.page()).toBe(1);
      expect(paginatedStore.totalPages()).toBe(2);

      paginatedStore.goToPage(2);
      TestBed.flushEffects();

      expect(paginatedStore.page()).toBe(2);
      expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
        page: 2,
      });
      expect(paginatedStore.totalPages()).toBe(2);
    });

    it('2) Desde la página 3, cambiar status genera EXACTAMENTE UNA petición, con page=1 (cuenta las llamadas)', () => {
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 100, pages: 5, next: null, prev: null },
          results: [mockCharacters.results[0]],
        }),
      );

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      paginatedStore.goToPage(3);
      TestBed.flushEffects();
      expect(paginatedStore.page()).toBe(3);

      const callsBefore = mockApiService.getCharacters.mock.calls.length;

      // Changing status must synchronously reset page to 1 and fire EXACTLY 1 request
      paginatedStore.selectStatus('alive');
      TestBed.flushEffects();

      expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBefore + 1);
      expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
        status: 'alive',
        page: 1,
      });
      expect(paginatedStore.page()).toBe(1);
    });

    it('3) Desde la página 3, teclear en el buscador NO cambia page; al confirmarse el término, UNA petición con page=1 y name', () => {
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 100, pages: 5, next: null, prev: null },
          results: [mockCharacters.results[0]],
        }),
      );

      vi.useFakeTimers();
      try {
        const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
        TestBed.flushEffects();

        paginatedStore.goToPage(3);
        TestBed.flushEffects();
        expect(paginatedStore.page()).toBe(3);

        const callsBefore = mockApiService.getCharacters.mock.calls.length;

        // Typing in the input does NOT change page immediately
        paginatedStore.setSearch('morty');
        TestBed.flushEffects();
        expect(paginatedStore.page()).toBe(3);
        expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBefore);

        // Advance 400ms to confirm debounced search: fires EXACTLY 1 request with page=1 and name
        vi.advanceTimersByTime(400);
        TestBed.flushEffects();

        expect(paginatedStore.page()).toBe(1);
        expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBefore + 1);
        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({
          name: 'morty',
          page: 1,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it('4) Cambiar de recurso reinicia page a 1', () => {
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 40, pages: 2, next: null, prev: null },
          results: [mockCharacters.results[0]],
        }),
      );

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      paginatedStore.goToPage(2);
      TestBed.flushEffects();
      expect(paginatedStore.page()).toBe(2);

      // Switch to episode
      paginatedStore.selectResource('episode');
      expect(paginatedStore.page()).toBe(1);

      TestBed.flushEffects();
      expect(mockApiService.getEpisodes).toHaveBeenLastCalledWith({ page: 1 });
    });

    it('5) Carrera: pedir página 2 y enseguida 3; la respuesta tardía de la 2 se descarta', () => {
      const page2Subject = new Subject<ApiResponse<Character>>();
      const page3Subject = new Subject<ApiResponse<Character>>();

      mockApiService.getCharacters.mockImplementation((query) => {
        if (query && typeof query === 'object' && query.page === 2) {
          return page2Subject.asObservable();
        }
        if (query && typeof query === 'object' && query.page === 3) {
          return page3Subject.asObservable();
        }
        return of({
          info: { count: 100, pages: 5, next: null, prev: null },
          results: [mockCharacters.results[0]],
        });
      });

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      // Go to page 2 then 3
      paginatedStore.goToPage(2);
      TestBed.flushEffects();

      paginatedStore.goToPage(3);
      TestBed.flushEffects();

      // Page 3 arrives first
      page3Subject.next({
        info: { count: 100, pages: 5, next: null, prev: null },
        results: [{ ...mockCharacters.results[0], name: 'Page 3 Morty' }],
      });
      page3Subject.complete();
      TestBed.flushEffects();

      // Late page 2 arrives second (out of order arrival)
      page2Subject.next({
        info: { count: 100, pages: 5, next: null, prev: null },
        results: [{ ...mockCharacters.results[0], name: 'Late Page 2 Rick' }],
      });
      page2Subject.complete();
      TestBed.flushEffects();

      // Only page 3 content is retained
      expect(paginatedStore.characters().length).toBe(1);
      expect(paginatedStore.characters()[0].name).toBe('Page 3 Morty');
    });

    it('6) 404 por página fuera de rango -> vacío sin error', () => {
      mockApiService.getCharacters.mockImplementation((query) => {
        if (query && typeof query === 'object' && query.page === 99) {
          // Service handles 404 and returns empty response
          return of({
            info: { count: 0, pages: 0, next: null, prev: null },
            results: [],
          });
        }
        return of({
          info: { count: 100, pages: 5, next: null, prev: null },
          results: [mockCharacters.results[0]],
        });
      });

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      // Force goToPage to out-of-range simulating external or url update
      paginatedStore.goToPage(99);
      // Wait: goToPage bounds to totalPages (5), so to test 404 from API we test when API returns 404:
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 0, pages: 0, next: null, prev: null },
          results: [],
        }),
      );

      paginatedStore.goToPage(2);
      TestBed.flushEffects();

      expect(paginatedStore.characters().length).toBe(0);
      expect(paginatedStore.isEmpty()).toBe(true);
      expect(paginatedStore.error()).toBeNull();
      expect(paginatedStore.totalPages()).toBe(0);
    });

    it('7) Eliminar en la pág. 1, ir a la 2 y volver: sigue oculto, sin mutar _data().items', () => {
      const page1Rick: Character = { ...mockCharacters.results[0], id: 101, name: 'Rick Page 1' };
      const page2Morty: Character = { ...mockCharacters.results[0], id: 102, name: 'Morty Page 2' };

      mockApiService.getCharacters.mockImplementation((query) => {
        if (query && typeof query === 'object' && query.page === 2) {
          return of({
            info: { count: 2, pages: 2, next: null, prev: null },
            results: [page2Morty],
          });
        }
        return of({
          info: { count: 2, pages: 2, next: null, prev: null },
          results: [page1Rick],
        });
      });

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      expect(paginatedStore.characters().length).toBe(1);
      expect(paginatedStore.characters()[0].id).toBe(101);

      // Remove locally on page 1
      paginatedStore.removeLocally(101);
      expect(paginatedStore.characters().length).toBe(0);
      expect(paginatedStore.hiddenCount()).toBe(1);
      // Underlying data is NOT mutated
      expect(paginatedStore.data().items.length).toBe(1);

      // Go to page 2
      paginatedStore.goToPage(2);
      TestBed.flushEffects();

      expect(paginatedStore.characters().length).toBe(1);
      expect(paginatedStore.characters()[0].id).toBe(102);
      expect(paginatedStore.hiddenCount()).toBe(1);

      // Return to page 1
      paginatedStore.goToPage(1);
      TestBed.flushEffects();

      // Remains hidden!
      expect(paginatedStore.characters().length).toBe(0);
      expect(paginatedStore.hiddenCount()).toBe(1);
      expect(paginatedStore.data().items.length).toBe(1);
    });

    it('8) nextPage en la última y prevPage en la 1 no lanzan petición', () => {
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 40, pages: 2, next: null, prev: null },
          results: [mockCharacters.results[0]],
        }),
      );

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      expect(paginatedStore.page()).toBe(1);
      const callsAtPage1 = mockApiService.getCharacters.mock.calls.length;

      // prevPage at page 1 must NOT fire request
      paginatedStore.prevPage();
      TestBed.flushEffects();
      expect(mockApiService.getCharacters.mock.calls.length).toBe(callsAtPage1);
      expect(paginatedStore.page()).toBe(1);

      // Go to page 2 (last page)
      paginatedStore.goToPage(2);
      TestBed.flushEffects();
      expect(paginatedStore.page()).toBe(2);
      const callsAtPage2 = mockApiService.getCharacters.mock.calls.length;

      // nextPage at last page must NOT fire request
      paginatedStore.nextPage();
      TestBed.flushEffects();
      expect(mockApiService.getCharacters.mock.calls.length).toBe(callsAtPage2);
      expect(paginatedStore.page()).toBe(2);
    });

    it('9) counts().character no se altera al paginar', () => {
      mockApiService.getCharacters.mockImplementation((query) => {
        if (query && typeof query === 'object' && query.page === 2) {
          return of({
            info: { count: 999, pages: 50, next: null, prev: null },
            results: [mockCharacters.results[0]],
          });
        }
        return of({
          info: { count: 826, pages: 42, next: null, prev: null },
          results: [mockCharacters.results[0]],
        });
      });

      const paginatedStore = TestBed.runInInjectionContext(() => new ExplorerStore());
      TestBed.flushEffects();

      expect(paginatedStore.counts().character).toBe(826);

      // Navigate to page 2
      paginatedStore.goToPage(2);
      TestBed.flushEffects();

      // Global count remains 826, not updated to 999
      expect(paginatedStore.counts().character).toBe(826);
    });
  });
});
