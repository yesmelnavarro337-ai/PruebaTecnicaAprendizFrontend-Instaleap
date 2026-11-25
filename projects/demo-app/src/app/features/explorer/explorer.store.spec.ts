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
    expect(mockApiService.getCharacters).toHaveBeenCalledWith({ status: null });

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
    expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: 'alive' });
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
    expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: 'dead' });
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

    expect(errorStore.loading()).toBe(false);
    expect(errorStore.error()).toContain('Error del servidor (500)');
    expect(errorStore.characters().length).toBe(0);
    expect(errorStore.isEmpty()).toBe(false);
  });

  it('recovers from error: switching resource after HTTP error dispatches a new request and updates state', () => {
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
          status: null,
          name: 'rick',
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
        expect(mockApiService.getEpisodes).toHaveBeenLastCalledWith({});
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
          status: null,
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
        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: null, name: 'rick' });

        // 2. Switch resource (resets searchInput and searchQuery to '' synchronously)
        store.selectResource('episode');
        TestBed.flushEffects();
        // Switch back to character (loads characters with status: null)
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
        expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: null, name: 'rick' });
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
