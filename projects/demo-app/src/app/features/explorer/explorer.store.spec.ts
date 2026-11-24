import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api.config';
import { RickAndMortyApiService } from '../../core/api/rick-and-morty-api.service';
import { ApiResponse } from '../../core/models/api.model';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';
import { ExplorerStore } from './explorer.store';

describe('ExplorerStore', () => {
  let store: ExplorerStore;
  let httpTesting: HttpTestingController;
  const testBaseUrl = 'https://test-api.instaleap.io/api';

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
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: testBaseUrl },
        RickAndMortyApiService,
        ExplorerStore,
      ],
    });

    httpTesting = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ExplorerStore);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('initializes with loading as true and isEmpty as false before the first effects flush', () => {
    expect(store.loading()).toBe(true);
    expect(store.isEmpty()).toBe(false);
  });

  it('triggers initial fetch for characters on construction', () => {
    TestBed.flushEffects();

    const req = httpTesting.expectOne(`${testBaseUrl}/character`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);

    expect(store.loading()).toBe(true);
    req.flush(mockCharacters);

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
    const req1 = httpTesting.expectOne(`${testBaseUrl}/character`);
    req1.flush(mockCharacters);

    // Set filter first
    store.selectStatus('alive');
    TestBed.flushEffects();
    const reqFilter = httpTesting.expectOne(`${testBaseUrl}/character?status=alive`);
    reqFilter.flush(mockCharacters);
    expect(store.statusFilter()).toBe('alive');

    // Switch to episode
    store.selectResource('episode');
    expect(store.resource()).toBe('episode');
    expect(store.statusFilter()).toBeNull(); // Reset in the same tick

    TestBed.flushEffects();
    const reqEpisode = httpTesting.expectOne(`${testBaseUrl}/episode`);
    expect(reqEpisode.request.params.keys().length).toBe(0); // Episode has NO status param
    reqEpisode.flush(mockEpisodes);

    expect(store.episodes().length).toBe(1);
    expect(store.characters().length).toBe(0);
    expect(store.statusFilterEnabled()).toBe(false);
  });

  it('requests location without status parameter', () => {
    TestBed.flushEffects();
    httpTesting.expectOne(`${testBaseUrl}/character`).flush(mockCharacters);

    store.selectResource('location');
    TestBed.flushEffects();

    const reqLocation = httpTesting.expectOne(`${testBaseUrl}/location`);
    expect(reqLocation.request.params.keys().length).toBe(0);
    reqLocation.flush(mockLocations);

    expect(store.locations().length).toBe(1);
    expect(store.locations()[0].name).toBe('Earth (C-137)');
  });

  it('changes status filter: triggers 1 request with status param', () => {
    TestBed.flushEffects();
    httpTesting.expectOne(`${testBaseUrl}/character`).flush(mockCharacters);

    store.selectStatus('dead');
    TestBed.flushEffects();

    const req = httpTesting.expectOne(`${testBaseUrl}/character?status=dead`);
    expect(req.request.params.get('status')).toBe('dead');
    req.flush(mockCharacters);

    expect(store.statusFilter()).toBe('dead');
  });

  it('ignores selectStatus when current resource is not character (does NOT make request)', () => {
    TestBed.flushEffects();
    httpTesting.expectOne(`${testBaseUrl}/character`).flush(mockCharacters);

    store.selectResource('episode');
    TestBed.flushEffects();
    httpTesting.expectOne(`${testBaseUrl}/episode`).flush(mockEpisodes);

    // Try setting status on episode
    store.selectStatus('alive');
    TestBed.flushEffects();

    // No HTTP requests should be dispatched
    httpTesting.expectNone(`${testBaseUrl}/episode?status=alive`);
    httpTesting.expectNone(`${testBaseUrl}/character?status=alive`);
    expect(store.statusFilter()).toBeNull();
  });

  it('does NOT make a new request when selecting the same resource', () => {
    TestBed.flushEffects();
    httpTesting.expectOne(`${testBaseUrl}/character`).flush(mockCharacters);

    // Re-select character
    store.selectResource('character');
    TestBed.flushEffects();

    // No new request
    httpTesting.expectNone(`${testBaseUrl}/character`);
  });

  it('race condition: switching resources quickly cancels earlier request and preserves latest response', () => {
    TestBed.flushEffects();
    const reqInitial = httpTesting.expectOne(`${testBaseUrl}/character`);
    reqInitial.flush(mockCharacters);

    // Switch to episode then quickly to location
    store.selectResource('episode');
    TestBed.flushEffects();
    const reqEpisode = httpTesting.expectOne(`${testBaseUrl}/episode`);

    store.selectResource('location');
    TestBed.flushEffects();

    // Episode request was cancelled by switchMap
    expect(reqEpisode.cancelled).toBe(true);

    const reqLocation = httpTesting.expectOne(`${testBaseUrl}/location`);
    reqLocation.flush(mockLocations);

    expect(store.resource()).toBe('location');
    expect(store.locations().length).toBe(1);
    expect(store.episodes().length).toBe(0);
    expect(store.loading()).toBe(false);
  });

  it('loading is true during request and becomes false when finished (without finalize)', () => {
    TestBed.flushEffects();
    const req = httpTesting.expectOne(`${testBaseUrl}/character`);
    expect(store.loading()).toBe(true);

    req.flush(mockCharacters);
    expect(store.loading()).toBe(false);
  });

  it('handles real HTTP error: sets error message in Spanish, empty data, loading false', () => {
    TestBed.flushEffects();
    const req = httpTesting.expectOne(`${testBaseUrl}/character`);
    expect(store.loading()).toBe(true);

    req.flush('Server error', {
      status: 500,
      statusText: 'Internal Server Error',
    });

    expect(store.loading()).toBe(false);
    expect(store.error()).toContain('Error del servidor (500)');
    expect(store.characters().length).toBe(0);
    expect(store.isEmpty()).toBe(false); // error is not empty
  });

  it('recovers from error: switching resource after HTTP error dispatches a new request and updates state', () => {
    TestBed.flushEffects();
    const reqInitial = httpTesting.expectOne(`${testBaseUrl}/character`);
    reqInitial.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(store.error()).toContain('Error del servidor (500)');
    expect(store.characters().length).toBe(0);

    // User recovers by switching resource to episodes
    store.selectResource('episode');
    TestBed.flushEffects();

    const reqEpisode = httpTesting.expectOne(`${testBaseUrl}/episode`);
    reqEpisode.flush(mockEpisodes);

    expect(store.resource()).toBe('episode');
    expect(store.error()).toBeNull();
    expect(store.episodes().length).toBe(1);
    expect(store.episodes()[0].name).toBe('Pilot');
    expect(store.loading()).toBe(false);
  });

  it('handles 404 empty response: data empty and error is null', () => {
    TestBed.flushEffects();
    const req = httpTesting.expectOne(`${testBaseUrl}/character`);

    req.flush(
      { error: 'There is nothing here' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.characters().length).toBe(0);
    expect(store.isEmpty()).toBe(true);
  });
});
