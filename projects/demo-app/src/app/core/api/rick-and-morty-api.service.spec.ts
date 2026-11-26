import { HttpErrorResponse } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ApiResponse } from '../models/api.model';
import { Character } from '../models/character.model';
import { Episode } from '../models/episode.model';
import { Location } from '../models/location.model';
import { API_BASE_URL } from './api.config';
import { RickAndMortyApiService } from './rick-and-morty-api.service';

describe('RickAndMortyApiService', () => {
  let service: RickAndMortyApiService;
  let httpTesting: HttpTestingController;
  const testBaseUrl = 'https://test-api.instaleap.io/api';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: testBaseUrl },
      ],
    });

    service = TestBed.inject(RickAndMortyApiService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('requests /character without params when status is null', () => {
    let response: ApiResponse<Character> | undefined;

    service.getCharacters(null).subscribe((res) => {
      response = res;
    });

    const req = httpTesting.expectOne(`${testBaseUrl}/character`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);

    const mockResponse: ApiResponse<Character> = {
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

    req.flush(mockResponse);
    expect(response?.results.length).toBe(1);
    expect(response?.results[0].name).toBe('Rick Sanchez');
  });

  it('requests /character with status query parameter when status is provided', () => {
    service.getCharacters('alive').subscribe();

    const req = httpTesting.expectOne((r) => r.url === `${testBaseUrl}/character`);
    expect(req.request.params.get('status')).toBe('alive');
    expect(req.request.params.keys()).toEqual(['status']);

    req.flush({
      info: { count: 0, pages: 0, next: null, prev: null },
      results: [],
    });
  });

  it('requests /character with name and status in ListQuery, trimming whitespace', () => {
    service.getCharacters({ name: '  rick  ', status: 'alive' }).subscribe();

    const req = httpTesting.expectOne((r) => r.url === `${testBaseUrl}/character`);
    expect(req.request.params.get('name')).toBe('rick');
    expect(req.request.params.get('status')).toBe('alive');
    expect(req.request.params.keys()).toEqual(['name', 'status']);

    req.flush({
      info: { count: 0, pages: 0, next: null, prev: null },
      results: [],
    });
  });

  it('omits name param when name is empty string or only whitespace', () => {
    service.getCharacters({ name: '   ', status: null }).subscribe();

    const req = httpTesting.expectOne(`${testBaseUrl}/character`);
    expect(req.request.params.keys().length).toBe(0);

    req.flush({
      info: { count: 0, pages: 0, next: null, prev: null },
      results: [],
    });
  });

  it('requests /episode and /location with trimmed name in ListQuery', () => {
    service.getEpisodes({ name: 'pilot' }).subscribe();
    const reqEp = httpTesting.expectOne((r) => r.url === `${testBaseUrl}/episode`);
    expect(reqEp.request.params.get('name')).toBe('pilot');
    reqEp.flush({ info: { count: 0, pages: 0, next: null, prev: null }, results: [] });

    service.getLocations({ name: 'earth' }).subscribe();
    const reqLoc = httpTesting.expectOne((r) => r.url === `${testBaseUrl}/location`);
    expect(reqLoc.request.params.get('name')).toBe('earth');
    reqLoc.flush({ info: { count: 0, pages: 0, next: null, prev: null }, results: [] });
  });

  it('requests /episode without status query parameter', () => {
    let response: ApiResponse<Episode> | undefined;

    service.getEpisodes().subscribe((res) => {
      response = res;
    });

    const req = httpTesting.expectOne(`${testBaseUrl}/episode`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);

    req.flush({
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

    expect(response?.results.length).toBe(1);
  });

  it('requests /location without status query parameter', () => {
    let response: ApiResponse<Location> | undefined;

    service.getLocations().subscribe((res) => {
      response = res;
    });

    const req = httpTesting.expectOne(`${testBaseUrl}/location`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);

    req.flush({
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

    expect(response?.results.length).toBe(1);
  });

  it('transforms 404 with exact body { error: "There is nothing here" } into empty ApiResponse', () => {
    let response: ApiResponse<Character> | undefined;
    let errorOccurred = false;

    service.getCharacters('dead').subscribe({
      next: (res) => {
        response = res;
      },
      error: () => {
        errorOccurred = true;
      },
    });

    const req = httpTesting.expectOne((r) => r.url === `${testBaseUrl}/character`);
    req.flush(
      { error: 'There is nothing here' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(errorOccurred).toBe(false);
    expect(response).toEqual({
      info: { count: 0, pages: 0, next: null, prev: null },
      results: [],
    });
  });

  it('propagates 404 with a different error body as a real error', () => {
    let errorResponse: HttpErrorResponse | undefined;

    service.getCharacters('alive').subscribe({
      next: () => {
        throw new Error('Should not succeed');
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          errorResponse = err;
        }
      },
    });

    const req = httpTesting.expectOne((r) => r.url === `${testBaseUrl}/character`);
    req.flush(
      { error: 'Endpoint route not recognized' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(errorResponse).toBeDefined();
    expect(errorResponse?.status).toBe(404);
  });

  it('propagates HTTP 500 server error as a real error', () => {
    let errorResponse: HttpErrorResponse | undefined;

    service.getEpisodes().subscribe({
      next: () => {
        throw new Error('Should not succeed');
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          errorResponse = err;
        }
      },
    });

    const req = httpTesting.expectOne(`${testBaseUrl}/episode`);
    req.flush('Internal Server Error', {
      status: 500,
      statusText: 'Internal Server Error',
    });

    expect(errorResponse).toBeDefined();
    expect(errorResponse?.status).toBe(500);
  });

  it('propagates status 0 network error as a real error', () => {
    let errorResponse: HttpErrorResponse | undefined;

    service.getLocations().subscribe({
      next: () => {
        throw new Error('Should not succeed');
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse) {
          errorResponse = err;
        }
      },
    });

    const req = httpTesting.expectOne(`${testBaseUrl}/location`);
    req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    expect(errorResponse).toBeDefined();
    expect(errorResponse?.status).toBe(0);
  });
});
