import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../core/api/api.config';
import { ApiResponse } from '../../core/models/api.model';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';
import { ExplorerStore } from './explorer.store';

describe('ExplorerStore transient retries', () => {
  const baseUrl = 'https://retry-test-api.instaleap.io/api';
  let http: HttpTestingController;

  const characterResponse = (): ApiResponse<Character> => ({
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
  });

  const episodeResponse = (): ApiResponse<Episode> => ({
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
  });

  const locationResponse = (): ApiResponse<Location> => ({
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
  });

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: baseUrl },
        ExplorerStore,
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const createStore = (): ExplorerStore => {
    const created = TestBed.runInInjectionContext(() => new ExplorerStore());
    TestBed.flushEffects();
    return created;
  };

  const flushCounts = (): void => {
    http.expectOne(`${baseUrl}/episode`).flush(episodeResponse());
    http.expectOne(`${baseUrl}/location`).flush(locationResponse());
  };

  it('retries a status 0 failure after 800ms and shows the successful response', () => {
    const store = createStore();
    flushCounts();

    http
      .expectOne(`${baseUrl}/character`)
      .flush('CORS blocked', { status: 0, statusText: 'Unknown Error' });
    expect(store.loading()).toBe(true);
    expect(store.error()).toBeNull();
    http.expectNone(`${baseUrl}/character`);

    vi.advanceTimersByTime(799);
    expect(store.loading()).toBe(true);
    expect(store.error()).toBeNull();
    http.expectNone(`${baseUrl}/character`);

    vi.advanceTimersByTime(1);
    http.expectOne(`${baseUrl}/character`).flush(characterResponse());

    expect(store.characters().length).toBe(1);
    expect(store.characters()[0].name).toBe('Rick Sanchez');
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
    http.expectNone(`${baseUrl}/character`);
  });

  it('maps the final error after three requests and two waits', () => {
    const store = createStore();
    flushCounts();

    http
      .expectOne(`${baseUrl}/character`)
      .flush('server error', { status: 500, statusText: 'Internal Server Error' });
    expect(store.loading()).toBe(true);
    expect(store.error()).toBeNull();
    vi.advanceTimersByTime(799);
    http.expectNone(`${baseUrl}/character`);
    vi.advanceTimersByTime(1);

    http
      .expectOne(`${baseUrl}/character`)
      .flush('server error', { status: 500, statusText: 'Internal Server Error' });
    expect(store.loading()).toBe(true);
    expect(store.error()).toBeNull();
    vi.advanceTimersByTime(1599);
    http.expectNone(`${baseUrl}/character`);
    vi.advanceTimersByTime(1);

    http
      .expectOne(`${baseUrl}/character`)
      .flush('server error', { status: 500, statusText: 'Internal Server Error' });

    expect(store.error()).toBe('Error del servidor (500). Por favor intente más tarde.');
    expect(store.loading()).toBe(false);
    expect(store.characters().length).toBe(0);
    http.expectNone(`${baseUrl}/character`);
  });

  it.each([429, 503])('retries transient status %i and then succeeds', (status: number) => {
    const store = createStore();
    flushCounts();

    http
      .expectOne(`${baseUrl}/character`)
      .flush('transient', { status, statusText: 'Transient' });
    expect(store.loading()).toBe(true);
    expect(store.error()).toBeNull();

    vi.advanceTimersByTime(800);
    http.expectOne(`${baseUrl}/character`).flush(characterResponse());

    expect(store.characters().length).toBe(1);
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
    http.expectNone(`${baseUrl}/character`);
  });

  it('does not retry the Rick and Morty 404 empty response', () => {
    const store = createStore();
    flushCounts();

    http.expectOne(`${baseUrl}/character`).flush(
      { error: 'There is nothing here' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.characters().length).toBe(0);
    expect(store.isEmpty()).toBe(true);

    vi.advanceTimersByTime(1600);
    http.expectNone(`${baseUrl}/character`);
  });

  it('cancels a pending retry when the resource changes during the wait', () => {
    const store = createStore();
    flushCounts();

    http
      .expectOne(`${baseUrl}/character`)
      .flush('CORS blocked', { status: 0, statusText: 'Unknown Error' });
    expect(store.error()).toBeNull();
    vi.advanceTimersByTime(400);

    store.selectResource('episode');
    TestBed.flushEffects();
    http.expectOne(`${baseUrl}/episode`).flush(episodeResponse());

    expect(store.resource()).toBe('episode');
    expect(store.episodes().length).toBe(1);
    expect(store.characters().length).toBe(0);
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);

    vi.advanceTimersByTime(1600);
    http.expectNone(`${baseUrl}/character`);
    expect(store.episodes().length).toBe(1);
    expect(store.characters().length).toBe(0);
  });

  it('keeps the manual retry working after transient retries are exhausted', () => {
    const store = createStore();
    flushCounts();

    http
      .expectOne(`${baseUrl}/character`)
      .flush('server error', { status: 500, statusText: 'Internal Server Error' });
    vi.advanceTimersByTime(800);
    http
      .expectOne(`${baseUrl}/character`)
      .flush('server error', { status: 500, statusText: 'Internal Server Error' });
    vi.advanceTimersByTime(1600);
    http
      .expectOne(`${baseUrl}/character`)
      .flush('server error', { status: 500, statusText: 'Internal Server Error' });
    expect(store.error()).toBe('Error del servidor (500). Por favor intente más tarde.');

    store.retry();
    TestBed.flushEffects();
    expect(store.loading()).toBe(true);
    expect(store.error()).toBeNull();

    http.expectOne(`${baseUrl}/character`).flush(characterResponse());

    expect(store.characters().length).toBe(1);
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
    http.expectNone(`${baseUrl}/character`);
  });
});
