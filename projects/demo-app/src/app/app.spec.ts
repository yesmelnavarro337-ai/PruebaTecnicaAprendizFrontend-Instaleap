import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { App } from './app';
import { RickAndMortyApiService } from './core/api/rick-and-morty-api.service';

describe('App', () => {
  const emptyResponse = {
    info: { count: 0, pages: 0, next: null, prev: null },
    results: [],
  };
  const mockApiService = {
    getCharacters: vi.fn().mockReturnValue(of(emptyResponse)),
    getEpisodes: vi.fn().mockReturnValue(of(emptyResponse)),
    getLocations: vi.fn().mockReturnValue(of(emptyResponse)),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RickAndMortyApiService, useValue: mockApiService },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain(
      'Rick and Morty Explorer',
    );
  });

  it('stretches the header container to the viewport edges without moving the hero content', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const rootEl: HTMLElement = fixture.nativeElement;
    const header = rootEl.querySelector<HTMLElement>('header');
    const headerContainer = header?.parentElement ?? null;
    const hero = rootEl.querySelector<HTMLElement>('section');
    const contentWrapper = hero?.parentElement ?? null;
    const explorer = rootEl.querySelector<HTMLElement>('app-explorer');
    const statusText = Array.from(header?.querySelectorAll('span') ?? []).find(
      (span) => span.textContent?.trim() === 'ARCHIVO MULTIVERSAL // CONSULTA',
    );

    expect(header?.classList.contains('w-full')).toBe(true);
    expect(header?.classList.contains('justify-between')).toBe(true);
    expect(headerContainer?.className).not.toContain('max-w-');
    expect(headerContainer?.className).not.toContain('mx-auto');
    expect(contentWrapper?.classList.contains('max-w-7xl')).toBe(true);
    expect(contentWrapper?.classList.contains('mx-auto')).toBe(true);
    expect(explorer?.parentElement).toBe(contentWrapper);
    expect(statusText?.classList.contains('hidden')).toBe(true);
    expect(statusText?.classList.contains('sm:inline')).toBe(true);
    expect(statusText?.parentElement?.classList.contains('text-xs')).toBe(true);
  });
});
