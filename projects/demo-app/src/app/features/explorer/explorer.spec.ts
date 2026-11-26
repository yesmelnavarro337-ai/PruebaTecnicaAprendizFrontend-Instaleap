import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { RickAndMortyApiService } from '../../core/api/rick-and-morty-api.service';
import { ApiResponse, StatusFilter } from '../../core/models/api.model';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';
import { AppExplorer } from './explorer';

describe('AppExplorer Component', () => {
  let fixture: ComponentFixture<AppExplorer>;
  let component: AppExplorer;
  let rootEl: HTMLElement;

  const detailDialog = (): HTMLElement | null => rootEl.querySelector('dialog');

  const detailField = (name: string): HTMLElement | undefined =>
    detailDialog()?.querySelector<HTMLElement>(`[data-field="${name}"]`) ?? undefined;

  const detailFieldText = (name: string): string =>
    detailField(name)?.textContent?.trim() ?? '';

  const findRetryButton = (root: HTMLElement): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Reintentar',
    );

  const resultsSectionFor = (root: HTMLElement): HTMLElement | undefined =>
    Array.from(root.querySelectorAll('h2'))
      .find((heading) => heading.textContent?.includes('Personajes'))
      ?.closest('section') ?? undefined;

  const exhaustTransientRetries = (): void => {
    vi.advanceTimersByTime(800);
    vi.advanceTimersByTime(1600);
    TestBed.flushEffects();
  };

  const counterCards = (root: HTMLElement): HTMLElement[] =>
    Array.from(
      root.querySelectorAll<HTMLElement>('[aria-label="Recurso y totales de la API"] > button'),
    );

  const totalsButtons = (root: HTMLElement): HTMLButtonElement[] =>
    Array.from(
      root.querySelectorAll<HTMLButtonElement>(
        '[aria-label="Recurso y totales de la API"] > button',
      ),
    );

  const counterCardData = (
    root: HTMLElement,
  ): { number: string; label: string }[] =>
    counterCards(root).map((card) => {
      const spans = card.querySelectorAll('span');
      return {
        number: spans[0]?.textContent?.trim() ?? '',
        label: spans[1]?.textContent?.trim() ?? '',
      };
    });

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
        type: 'Scientist',
        gender: 'Male',
        origin: { name: 'Earth (C-137)', url: '' },
        location: { name: 'Citadel of Ricks', url: '' },
        image: 'https://rickandmortyapi.com/api/character/avatar/1.jpeg',
        episode: ['https://rickandmortyapi.com/api/episode/1'],
        url: 'https://rickandmortyapi.com/api/character/1',
        created: '2017-11-04T18:48:46.250Z',
      },
    ],
  };

  const mockEpisodes: ApiResponse<Episode> = {
    info: { count: 1, pages: 1, next: null, prev: null },
    results: [
      {
        id: 1,
        name: 'Pilot',
        air_date: 'December 2, 2013',
        episode: 'S01E01',
        characters: ['https://rickandmortyapi.com/api/character/1'],
        url: 'https://rickandmortyapi.com/api/episode/1',
        created: '2017-11-10T12:56:33.798Z',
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

  beforeAll(() => {
    // Stubs for native HTMLDialogElement in jsdom
    if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
        Object.defineProperty(this, 'open', { configurable: true, get: () => true });
      };
    }
    if (typeof HTMLDialogElement.prototype.close !== 'function') {
      HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        this.removeAttribute('open');
        Object.defineProperty(this, 'open', { configurable: true, get: () => false });
      };
    }
  });

  beforeEach(async () => {
    mockApiService = {
      getCharacters: vi.fn().mockReturnValue(of(mockCharacters)),
      getEpisodes: vi.fn().mockReturnValue(of(mockEpisodes)),
      getLocations: vi.fn().mockReturnValue(of(mockLocations)),
    };

    await TestBed.configureTestingModule({
      imports: [AppExplorer],
      providers: [
        { provide: RickAndMortyApiService, useValue: mockApiService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppExplorer);
    component = fixture.componentInstance;
    rootEl = fixture.nativeElement;
  });

  it('initial load shows 5 Character headers and character rows', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(mockApiService.getCharacters).toHaveBeenCalledWith({ page: 1 });

    const ths = rootEl.querySelectorAll('thead th');
    // 5 data columns + 1 Acciones column = 6
    expect(ths.length).toBe(6);
    expect(ths[0].textContent?.trim()).toBe('ID');
    expect(ths[1].textContent?.trim()).toBe('Nombre');
    expect(ths[2].textContent?.trim()).toBe('Estado');
    expect(ths[3].textContent?.trim()).toBe('Especie');
    expect(ths[4].textContent?.trim()).toBe('Género');
    expect(ths[5].textContent?.trim()).toBe('Acciones');

    const tds = rootEl.querySelectorAll('tbody tr td');
    expect(tds[0].textContent?.trim()).toBe('1');
    expect(tds[1].textContent?.trim()).toBe('Rick Sanchez');
    expect(tds[2].textContent?.trim()).toBe('Vivo');
    expect(tds[3].textContent?.trim()).toBe('Human');
    expect(tds[4].textContent?.trim()).toBe('Masculino');
  });

  it('selecting Episodes sends request WITHOUT status, updates headers, disables filter and shows explanation', () => {
    fixture.detectChanges();
    TestBed.flushEffects();

    // Change resource to episodes
    component.store.selectResource('episode');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    // 1 call from initial counts + 1 call from data change = 2 calls
    expect(mockApiService.getEpisodes).toHaveBeenCalledTimes(2);

    // Check episode table headers: ID, Nombre, Código, Fecha de emisión, Acciones
    const ths = rootEl.querySelectorAll('thead th');
    expect(ths.length).toBe(5);
    expect(ths[0].textContent?.trim()).toBe('ID');
    expect(ths[1].textContent?.trim()).toBe('Nombre');
    expect(ths[2].textContent?.trim()).toBe('Código');
    expect(ths[3].textContent?.trim()).toBe('Fecha de emisión');
    expect(ths[4].textContent?.trim()).toBe('Acciones');

    // Explanation message is visible
    expect(rootEl.textContent).toContain(
      'El filtro de estado solo está disponible para Personajes.',
    );
  });

  it('renders the status hint outside the filter row only when the filter is disabled', () => {
    const filterRowFor = (): HTMLElement | null =>
      Array.from(rootEl.querySelectorAll<HTMLElement>('ui-select')).find(
        (select) =>
          select.querySelector('label')?.textContent?.trim() === 'Recurso',
      )?.parentElement?.parentElement ?? null;

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(rootEl.querySelector('#status-filter-hint')).toBeNull();
    expect(filterRowFor()?.children.length).toBe(3);

    component.store.selectResource('episode');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const hint = rootEl.querySelector<HTMLElement>('#status-filter-hint');
    const filterRow = filterRowFor();
    const statusSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const statusContainer =
      statusSelect?.closest<HTMLElement>('div.shrink-0') ?? null;

    expect(hint?.textContent?.trim()).toBe(
      'El filtro de estado solo está disponible para Personajes.',
    );
    expect(hint?.getAttribute('role')).toBe('note');
    expect(hint?.className.trim()).toBe('mt-2 text-xs text-on-surface-muted');
    expect(filterRow?.contains(hint ?? null)).toBe(false);
    expect(statusContainer?.contains(hint ?? null)).toBe(false);
    expect(hint?.parentElement).toBe(filterRow?.parentElement);
    expect(filterRow?.children.length).toBe(3);

    component.store.selectResource('character');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(rootEl.querySelector('#status-filter-hint')).toBeNull();
    expect(filterRowFor()?.children.length).toBe(3);
  });

  it('renders Recurso with a ui-select and visible aligned labels', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const selects = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    );
    const resourceSelect = selects.find(
      (select) => select.querySelector('label')?.textContent?.trim() === 'Recurso',
    );
    const statusSelect = selects.find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const searchRegion = rootEl.querySelector<HTMLElement>('[role="search"]');
    const searchLabel = searchRegion?.querySelector<HTMLElement>('label');
    const statusWrapper = statusSelect?.parentElement?.parentElement ?? null;
    const filterRow = resourceSelect?.parentElement?.parentElement ?? null;

    expect(resourceSelect).toBeDefined();
    expect(statusSelect).toBeDefined();
    expect(rootEl.querySelector('fieldset')).toBeNull();
    expect(
      rootEl.querySelector('input[type="radio"][name="resource"]'),
    ).toBeNull();
    expect(resourceSelect?.textContent).toContain('Seleccione recurso');
    expect(searchLabel?.classList.contains('sr-only')).toBe(false);
    expect(statusWrapper?.className).not.toContain('[&_label]:sr-only');
    expect(filterRow?.classList.contains('flex')).toBe(true);
    expect(filterRow?.classList.contains('lg:items-end')).toBe(true);

    const resourceControl = resourceSelect?.querySelector<HTMLSelectElement>('select');
    if (!resourceControl) {
      throw new Error('Missing resource select');
    }
    resourceControl.value = 'episode';
    resourceControl.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.resource()).toBe('episode');
  });

  it('selecting Alive triggers request with status=alive query param', () => {
    fixture.detectChanges();
    TestBed.flushEffects();

    component.store.selectStatus('alive');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(mockApiService.getCharacters).toHaveBeenCalledWith({ status: 'alive', page: 1 });
    expect(component.store.statusFilter()).toBe('alive');
  });

  it('selecting Todos los estados clears the status filter without status param and keeps counts', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const statusSelect = Array.from(
      rootEl.querySelectorAll<HTMLSelectElement>('select'),
    )[1];
    if (!statusSelect) {
      throw new Error('Missing status select');
    }
    statusSelect.value = 'alive';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.statusFilter()).toBe('alive');
    expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ status: 'alive', page: 1 });

    const countsBefore = component.store.counts().character;

    statusSelect.value = 'all';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.statusFilter()).toBeNull();
    expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ page: 1 });
    expect(component.store.counts().character).toBe(countsBefore);
  });

  it('404 empty response shows contextual empty message and NO error alert banner', () => {
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: 0, pages: 0, next: null, prev: null },
        results: [],
      }),
    );

    const emptyFixture = TestBed.createComponent(AppExplorer);
    emptyFixture.detectChanges();
    TestBed.flushEffects();
    emptyFixture.detectChanges();

    expect(emptyFixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(emptyFixture.nativeElement.textContent).toContain('No hay resultados.');
  });

  it('HTTP 500 error displays error banner with role="alert"', () => {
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

      const errorFixture = TestBed.createComponent(AppExplorer);
      errorFixture.detectChanges();
      TestBed.flushEffects();
      exhaustTransientRetries();
      errorFixture.detectChanges();

      const alert = errorFixture.nativeElement.querySelector('[role="alert"]');
      expect(alert).not.toBeNull();
      expect(alert?.textContent).toContain('Error del servidor (500)');
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders the three global counters outside the role="search" filters panel', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const counterGroup = rootEl.querySelector('[aria-label="Recurso y totales de la API"]');
    const chips = counterGroup ? Array.from(counterGroup.children) : [];

    expect(counterGroup).not.toBeNull();
    expect(chips.length).toBe(3);
    expect(counterGroup?.closest('[role="search"]')).toBeNull();
    for (const chip of chips) {
      expect(chip.closest('[role="search"]')).toBeNull();
    }
  });

  it('renders global counter cards with aria-hidden SVG and separate number/label spans using readable typography', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const cards = counterCards(rootEl);

    expect(cards.length).toBe(3);
    for (const card of cards) {
      expect(card.classList.contains('rounded-xl')).toBe(true);
      expect(card.classList.contains('border')).toBe(true);
      expect(card.classList.contains('border-border')).toBe(true);
      expect(
        card.classList.contains('bg-surface-muted/60') ||
          card.classList.contains('bg-primary'),
      ).toBe(true);
      expect(card.classList.contains('px-2')).toBe(true);
      expect(card.classList.contains('sm:px-4')).toBe(true);
      expect(card.classList.contains('py-3')).toBe(true);
      expect(card.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');

      const spans = card.querySelectorAll('span');
      expect(spans.length).toBe(2);
      expect(spans[0]?.classList.contains('font-display')).toBe(true);
      expect(spans[0]?.classList.contains('text-xl')).toBe(true);
      expect(spans[0]?.classList.contains('sm:text-2xl')).toBe(true);
      expect(
        spans[0]?.classList.contains('text-on-surface') ||
          spans[0]?.classList.contains('text-on-primary'),
      ).toBe(true);
      expect(spans[1]?.classList.contains('text-xs')).toBe(true);
      expect(spans[1]?.classList.contains('sm:uppercase')).toBe(true);
      expect(spans[1]?.classList.contains('sm:tracking-wide')).toBe(true);
      expect(
        spans[1]?.classList.contains('text-on-surface-muted') ||
          spans[1]?.classList.contains('text-on-primary'),
      ).toBe(true);
      expect(spans[1]?.classList.contains('text-[9px]')).toBe(false);
      expect(spans[1]?.classList.contains('text-[10px]')).toBe(false);
    }
  });

  it('shows 826 Personajes, 51 Episodios and 126 Ubicaciones from store.counts()', () => {
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: 826, pages: 1, next: null, prev: null },
        results: mockCharacters.results,
      }),
    );
    mockApiService.getEpisodes.mockReturnValue(
      of({
        info: { count: 51, pages: 1, next: null, prev: null },
        results: mockEpisodes.results,
      }),
    );
    mockApiService.getLocations.mockReturnValue(
      of({
        info: { count: 126, pages: 1, next: null, prev: null },
        results: mockLocations.results,
      }),
    );

    const totalsFixture = TestBed.createComponent(AppExplorer);
    totalsFixture.detectChanges();
    TestBed.flushEffects();
    totalsFixture.detectChanges();
    const totalsRoot: HTMLElement = totalsFixture.nativeElement;

    expect(counterCardData(totalsRoot)).toEqual([
      { number: '826', label: 'Personajes' },
      { number: '51', label: 'Episodios' },
      { number: '126', label: 'Ubicaciones' },
    ]);
  });

  it('shows an em dash for every global counter while counts() is null', () => {
    mockApiService.getCharacters.mockReturnValue(NEVER);
    mockApiService.getEpisodes.mockReturnValue(NEVER);
    mockApiService.getLocations.mockReturnValue(NEVER);

    const pendingFixture = TestBed.createComponent(AppExplorer);
    pendingFixture.detectChanges();
    TestBed.flushEffects();
    pendingFixture.detectChanges();
    const pendingRoot: HTMLElement = pendingFixture.nativeElement;

    expect(counterCardData(pendingRoot)).toEqual([
      { number: '—', label: 'Personajes' },
      { number: '—', label: 'Episodios' },
      { number: '—', label: 'Ubicaciones' },
    ]);
  });

  it('does not change the global counters after a search', () => {
    vi.useFakeTimers();
    try {
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 826, pages: 1, next: null, prev: null },
          results: mockCharacters.results,
        }),
      );
      mockApiService.getEpisodes.mockReturnValue(
        of({
          info: { count: 51, pages: 1, next: null, prev: null },
          results: mockEpisodes.results,
        }),
      );
      mockApiService.getLocations.mockReturnValue(
        of({
          info: { count: 126, pages: 1, next: null, prev: null },
          results: mockLocations.results,
        }),
      );

      const totalsFixture = TestBed.createComponent(AppExplorer);
      totalsFixture.detectChanges();
      TestBed.flushEffects();
      totalsFixture.detectChanges();
      const totalsRoot: HTMLElement = totalsFixture.nativeElement;
      const beforeSearch = counterCardData(totalsRoot);

      expect(beforeSearch).toEqual([
        { number: '826', label: 'Personajes' },
        { number: '51', label: 'Episodios' },
        { number: '126', label: 'Ubicaciones' },
      ]);

      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 0, pages: 0, next: null, prev: null },
          results: [],
        }),
      );
      totalsFixture.componentInstance.store.setSearch('xyz');
      vi.advanceTimersByTime(400);
      TestBed.flushEffects();
      totalsFixture.detectChanges();
      TestBed.flushEffects();
      totalsFixture.detectChanges();

      expect(counterCardData(totalsRoot)).toEqual(beforeSearch);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders Recurso with a ui-select, changing the store on selection', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const selects = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    );
    const resourceSelect = selects.find(
      (select) => select.querySelector('label')?.textContent?.trim() === 'Recurso',
    );
    const statusSelect = selects.find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const searchRegion = rootEl.querySelector<HTMLElement>('[role="search"]');
    const controls = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select, [role="search"]'),
    );
    const resourceIndex = resourceSelect ? controls.indexOf(resourceSelect) : -1;
    const statusIndex = statusSelect ? controls.indexOf(statusSelect) : -1;
    const searchIndex = searchRegion ? controls.indexOf(searchRegion) : -1;
    const resourceControl = resourceSelect?.querySelector<HTMLSelectElement>('select');

    expect(resourceSelect?.querySelector('label')?.textContent?.trim()).toBe('Recurso');
    expect(resourceSelect?.textContent).toContain('Seleccione recurso');
    expect(rootEl.querySelector('fieldset')).toBeNull();
    expect(
      rootEl.querySelector('input[type="radio"][name="resource"]'),
    ).toBeNull();
    expect(resourceIndex).toBeLessThan(statusIndex);
    expect(statusIndex).toBeLessThan(searchIndex);
    expect(rootEl.querySelector('[role="tablist"]')).toBeNull();
    if (!resourceControl) {
      throw new Error('Missing resource select');
    }
    expect(resourceControl.value).toBe('character');

    resourceControl.value = 'episode';
    resourceControl.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.resource()).toBe('episode');
  });

  it('renders one shared resource icon in each totals card', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const icons = rootEl.querySelectorAll<HTMLElement>('app-resource-icon');
    const cards = counterCards(rootEl);

    expect(icons.length).toBe(3);
    expect(cards.length).toBe(3);
    for (const card of cards) {
      expect(card.querySelectorAll('app-resource-icon').length).toBe(1);
    }
  });

  it('shows a visible aria-hidden resource icon in every totals card on mobile', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const cards = counterCards(rootEl);

    expect(cards.length).toBe(3);
    for (const card of cards) {
      const icon = card.querySelector<HTMLElement>('app-resource-icon');
      const svg = icon?.querySelector<SVGElement>('svg[aria-hidden="true"]');
      const iconTile = icon?.parentElement;

      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(iconTile?.classList.contains('inline-flex')).toBe(true);
      expect(iconTile?.classList.contains('h-9')).toBe(true);
      expect(iconTile?.classList.contains('w-9')).toBe(true);
      expect(iconTile?.className).not.toContain('hidden');
      expect(iconTile?.className).not.toContain('invisible');
      expect(icon?.className).not.toContain('hidden');
      expect(icon?.className).not.toContain('invisible');
    }
  });

  it('renders totals with a three-column grid on small screens', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const totals = rootEl.querySelector<HTMLElement>('[aria-label="Recurso y totales de la API"]');

    expect(totals?.classList.contains('grid')).toBe(true);
    expect(totals?.classList.contains('grid-cols-3')).toBe(true);
    expect(totals?.classList.contains('gap-2')).toBe(true);
    expect(totals?.classList.contains('sm:flex')).toBe(true);
  });

  it('keeps base total cards without flex-1', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const cards = Array.from(
      rootEl.querySelectorAll<HTMLElement>('[aria-label="Recurso y totales de la API"] > button'),
    );

    expect(cards.length).toBe(3);
    for (const card of cards) {
      expect(card.classList.contains('flex-1')).toBe(false);
      expect(card.classList.contains('flex-col')).toBe(true);
      expect(card.classList.contains('items-center')).toBe(true);
      expect(card.classList.contains('text-center')).toBe(true);
      expect(card.classList.contains('sm:flex-row')).toBe(true);
    }
  });

  it('exposes the totals as pressed-state resource buttons', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const group = rootEl.querySelector('[role="group"][aria-label="Recurso y totales de la API"]');
    const buttons = totalsButtons(rootEl);

    expect(group).not.toBeNull();
    expect(buttons.length).toBe(3);
    expect(buttons.map((button) => button.type)).toEqual(['button', 'button', 'button']);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
    ]);
  });

  it('uses the existing selected and unselected classes on totals buttons', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const [active, inactive] = totalsButtons(rootEl);

    expect(active?.classList.contains('bg-primary')).toBe(true);
    expect(active?.classList.contains('text-on-primary')).toBe(true);
    expect(active?.classList.contains('shadow')).toBe(true);
    expect(inactive?.classList.contains('text-on-surface-muted')).toBe(true);
    expect(inactive?.classList.contains('hover:bg-primary/10')).toBe(true);
    expect(inactive?.classList.contains('hover:text-primary')).toBe(true);

    for (const button of totalsButtons(rootEl)) {
      expect(button.classList.contains('min-h-[44px]')).toBe(true);
      expect(button.classList.contains('focus-visible:ring-2')).toBe(true);
      expect(button.classList.contains('focus-visible:ring-ring')).toBe(true);
      expect(button.classList.contains('focus-visible:ring-offset-2')).toBe(true);
      expect(button.classList.contains('focus-visible:ring-offset-surface')).toBe(true);
      expect(button.querySelectorAll('span')[1]?.classList.contains('text-xs')).toBe(true);
    }
  });

  it('selects the clicked totals resource through the same resource handler', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const resourceSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find((select) => select.querySelector('label')?.textContent?.trim() === 'Recurso');
    const nativeResourceSelect = resourceSelect?.querySelector<HTMLSelectElement>('select');
    const requestCountBefore = mockApiService.getEpisodes.mock.calls.length;

    totalsButtons(rootEl)[1]?.click();
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.resource()).toBe('episode');
    expect(nativeResourceSelect?.value).toBe('episode');
    expect(totalsButtons(rootEl).map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(mockApiService.getEpisodes.mock.calls.length).toBe(requestCountBefore + 1);
  });

  it('updates totals aria-pressed when the resource select changes', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const resourceSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find((select) => select.querySelector('label')?.textContent?.trim() === 'Recurso');
    const nativeResourceSelect = resourceSelect?.querySelector<HTMLSelectElement>('select');

    if (nativeResourceSelect) {
      nativeResourceSelect.value = 'location';
    }
    nativeResourceSelect?.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.resource()).toBe('location');
    expect(totalsButtons(rootEl).map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
    ]);
  });

  it('does not request again when the already active totals card is clicked', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const requestCountBefore = mockApiService.getCharacters.mock.calls.length;

    totalsButtons(rootEl)[0]?.click();
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.resource()).toBe('character');
    expect(mockApiService.getCharacters.mock.calls.length).toBe(requestCountBefore);
  });

  it('resets the status filter and pagination when a totals card changes the resource', () => {
    mockApiService.getCharacters.mockReturnValue(
      of({
        ...mockCharacters,
        info: { ...mockCharacters.info, pages: 2 },
      }),
    );

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    component.store.selectStatus('alive');
    component.store.nextPage();
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.statusFilter()).toBe('alive');
    expect(component.store.page()).toBe(2);

    totalsButtons(rootEl)[2]?.click();
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.store.resource()).toBe('location');
    expect(component.store.statusFilter()).toBeNull();
    expect(component.store.page()).toBe(1);
  });

  it('keeps exactly two ui-select controls after converting totals to buttons', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const selects = rootEl.querySelectorAll('ui-select');
    const labels = Array.from(selects).map(
      (select) => select.querySelector('label')?.textContent?.trim() ?? '',
    );

    expect(selects.length).toBe(2);
    expect(labels).toEqual(['Recurso', 'Filtro de Estado']);
  });

  it('keeps visible labels aligned in the responsive filter bar', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const selects = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    );
    const resourceSelect = selects.find(
      (select) => select.querySelector('label')?.textContent?.trim() === 'Recurso',
    );
    const statusSelect = selects.find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const searchRegion = rootEl.querySelector<HTMLElement>('[role="search"]');
    const searchLabel = searchRegion?.querySelector<HTMLElement>('label');
    const filterRow = resourceSelect?.parentElement?.parentElement ?? null;
    const statusWrapper = statusSelect?.parentElement?.parentElement ?? null;

    expect(resourceSelect?.querySelector('label')?.classList.contains('sr-only')).toBe(false);
    expect(statusSelect?.querySelector('label')?.classList.contains('sr-only')).toBe(false);
    expect(searchLabel?.classList.contains('sr-only')).toBe(false);
    expect(searchLabel?.classList.contains('block')).toBe(true);
    expect(searchLabel?.classList.contains('font-semibold')).toBe(true);
    expect(filterRow?.classList.contains('flex')).toBe(true);
    expect(filterRow?.classList.contains('flex-col')).toBe(true);
    expect(filterRow?.classList.contains('lg:flex-row')).toBe(true);
    expect(filterRow?.classList.contains('lg:items-end')).toBe(true);
    expect(statusWrapper?.className).not.toContain('[&_label]:sr-only');
  });

  it('pads the status select so the dot does not overlap the value', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const statusSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const statusInner = statusSelect?.parentElement ?? null;

    expect(statusInner?.classList.contains('[&_select]:pl-9')).toBe(true);
    expect(statusInner?.classList.contains('[&_select]:h-10')).toBe(true);
    expect(statusInner?.classList.contains('lg:' + '[&_select]:h-10')).toBe(false);
  });

  it('anchors the status dot to the select bottom at every breakpoint', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const statusSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const dot = statusSelect?.parentElement?.querySelector<HTMLElement>(
      'span[aria-hidden="true"]',
    );

    expect(dot?.classList.contains('top-1/2')).toBe(false);
    expect(dot?.classList.contains('-translate-y-1/2')).toBe(false);
    expect(dot?.classList.contains('bottom-5')).toBe(true);
    expect(dot?.classList.contains('translate-y-1/2')).toBe(true);
    expect(dot?.classList.contains('left-3')).toBe(true);
    expect(dot?.classList.contains('z-10')).toBe(true);
    expect(dot?.classList.contains('pointer-events-none')).toBe(true);
  });

  it('places the status dot after the select with z-10 so it stays visible', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const statusSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const dot = statusSelect?.parentElement?.querySelector<HTMLElement>(
      'span[aria-hidden="true"]',
    );

    expect(statusSelect?.nextElementSibling).toBe(dot);
    expect(dot?.classList.contains('z-10')).toBe(true);
  });

  it('uses a responsive flex filter bar without a four-column grid', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const resourceSelect = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    ).find(
      (select) => select.querySelector('label')?.textContent?.trim() === 'Recurso',
    );
    const filterBar = resourceSelect?.parentElement?.parentElement ?? null;

    expect(filterBar?.classList.contains('flex')).toBe(true);
    expect(filterBar?.classList.contains('flex-col')).toBe(true);
    expect(filterBar?.classList.contains('lg:flex-row')).toBe(true);
    expect(filterBar?.classList.contains('lg:items-end')).toBe(true);
    expect(filterBar?.classList.contains('grid')).toBe(false);
  });

  it('shows the status filter dot classes for every status and dims it when disabled', () => {
    const statusDot = (): HTMLElement | null => {
      const statusSelect = Array.from(
        rootEl.querySelectorAll<HTMLElement>('ui-select'),
      ).find(
        (select) =>
          select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
      );
      return (
        statusSelect?.parentElement?.querySelector<HTMLElement>(
          'span[aria-hidden="true"]',
        ) ?? null
      );
    };

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(statusDot()?.classList.contains('border')).toBe(true);
    expect(statusDot()?.classList.contains('border-on-surface-muted')).toBe(true);
    expect(statusDot()?.classList.contains('bg-primary')).toBe(false);

    const statuses: StatusFilter[] = ['alive', 'dead', 'unknown'];
    for (const status of statuses) {
      component.store.selectStatus(status);
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();
      const expected =
        status === 'alive'
          ? 'bg-primary'
          : status === 'dead'
            ? 'bg-danger-fg'
            : 'bg-on-surface-muted';
      expect(statusDot()?.classList.contains(expected)).toBe(true);
    }

    component.store.selectResource('episode');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(statusDot()?.classList.contains('opacity-50')).toBe(true);
  });

  it('updates the search placeholder with the selected resource', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const input = rootEl.querySelector<HTMLInputElement>('input[type="search"]');
    expect(input?.getAttribute('placeholder')).toBe('Buscar personajes…');

    component.store.selectResource('episode');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(input?.getAttribute('placeholder')).toBe('Buscar episodios…');

    component.store.selectResource('location');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(input?.getAttribute('placeholder')).toBe('Buscar ubicaciones…');
  });

  it('shows a Reintentar ui-button only while an error is present and retries the failed request', () => {
    vi.useFakeTimers();
    try {
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(findRetryButton(rootEl)).toBeUndefined();

      mockApiService.getCharacters.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Internal Server Error',
            }),
        ),
      );

      const errorFixture = TestBed.createComponent(AppExplorer);
      errorFixture.detectChanges();
      TestBed.flushEffects();
      exhaustTransientRetries();
      errorFixture.detectChanges();
      const errorRoot: HTMLElement = errorFixture.nativeElement;

      const retryButton = findRetryButton(errorRoot);
      expect(retryButton).toBeDefined();
      expect(retryButton?.closest('ui-button')).not.toBeNull();

      const callsBeforeClick = mockApiService.getCharacters.mock.calls.length;
      retryButton?.click();
      TestBed.flushEffects();
      exhaustTransientRetries();
      errorFixture.detectChanges();

      expect(mockApiService.getCharacters.mock.calls.length).toBe(callsBeforeClick + 1);
      expect(mockApiService.getCharacters).toHaveBeenLastCalledWith({ page: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps keyboard focus inside results after a successful retry', () => {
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

      const retryFixture = TestBed.createComponent(AppExplorer);
      retryFixture.detectChanges();
      TestBed.flushEffects();
      exhaustTransientRetries();
      retryFixture.detectChanges();
      const retryRoot: HTMLElement = retryFixture.nativeElement;

      const retryButton = findRetryButton(retryRoot);
      const resultsSection = resultsSectionFor(retryRoot);
      expect(retryButton).toBeDefined();
      expect(resultsSection).not.toBeUndefined();
      retryButton?.focus();
      expect(document.activeElement).toBe(retryButton);

      mockApiService.getCharacters.mockReturnValue(of(mockCharacters));
      retryButton?.click();
      TestBed.flushEffects();
      retryFixture.detectChanges();
      TestBed.flushEffects();
      retryFixture.detectChanges();

      expect(findRetryButton(retryRoot)).toBeUndefined();
      expect(document.activeElement).not.toBe(document.body);
      expect(resultsSection?.contains(document.activeElement)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps keyboard focus inside results when retry fails again', () => {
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

      const retryFixture = TestBed.createComponent(AppExplorer);
      retryFixture.detectChanges();
      TestBed.flushEffects();
      exhaustTransientRetries();
      retryFixture.detectChanges();
      const retryRoot: HTMLElement = retryFixture.nativeElement;

      const retryButton = findRetryButton(retryRoot);
      const resultsSection = resultsSectionFor(retryRoot);
      expect(retryButton).toBeDefined();
      expect(resultsSection).not.toBeUndefined();
      retryButton?.focus();
      expect(document.activeElement).toBe(retryButton);

      mockApiService.getCharacters.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Internal Server Error',
            }),
        ),
      );
      retryButton?.click();
      TestBed.flushEffects();
      exhaustTransientRetries();
      retryFixture.detectChanges();
      TestBed.flushEffects();
      retryFixture.detectChanges();

      expect(findRetryButton(retryRoot)).toBeDefined();
      expect(document.activeElement).not.toBe(document.body);
      expect(resultsSection?.contains(document.activeElement)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('"view" action opens modal displaying all resource fields and close button closes it', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    // Click "Ver fila 1"
    const viewButton = rootEl.querySelector(
      'button[aria-label="Ver fila 1"]',
    ) as HTMLButtonElement;
    expect(viewButton).not.toBeNull();
    viewButton.click();
    fixture.detectChanges();

    // Detail modal is open
    const detailDialog = rootEl.querySelectorAll('dialog')[0];
    expect(detailDialog.hasAttribute('open') || detailDialog.open).toBe(true);

    // Verify all character fields are rendered
    expect(detailDialog.textContent).toContain('Rick Sanchez');
    expect(detailDialog.textContent).toContain('Scientist');
    expect(detailDialog.textContent).toContain('Earth (C-137)');
    expect(detailDialog.textContent).toContain('Citadel of Ricks');
    expect(detailDialog.textContent).toContain('1 apariciones');

    const img = detailDialog.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe(mockCharacters.results[0].image);
    expect(img?.getAttribute('alt')).toBe('Rick Sanchez');

    // Click Close button inside detail card
    const closeBtn = detailDialog.querySelector('ui-button') as HTMLElement;
    closeBtn.querySelector('button')?.click();
    fixture.detectChanges();

    expect(component.activeDetail()).toBeNull();
  });

  it('shows every character field with links and episode IDs in the detail modal', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const record = {
      ...mockCharacters.results[0],
      type: '',
      origin: {
        name: 'Earth (C-137)',
        url: 'https://rickandmortyapi.com/api/location/1',
      },
      location: {
        name: 'Citadel of Ricks',
        url: 'https://rickandmortyapi.com/api/location/3',
      },
      episode: [
        'https://rickandmortyapi.com/api/episode/1',
        'https://rickandmortyapi.com/api/episode/25',
      ],
    };
    component.activeDetail.set({ resource: 'character', record });
    fixture.detectChanges();

    expect(detailFieldText('character-id')).toBe('1');
    expect(detailFieldText('character-name')).toBe('Rick Sanchez');
    expect(detailFieldText('character-status')).toBe('Vivo');
    expect(detailFieldText('character-species')).toBe('Human');
    expect(detailFieldText('character-type')).toBe('—');
    expect(detailFieldText('character-gender')).toBe('Masculino');
    expect(detailFieldText('character-origin')).toContain('Earth (C-137)');
    expect(detailFieldText('character-location')).toContain('Citadel of Ricks');
    expect(
      detailDialog()
        ?.querySelector<HTMLImageElement>('img[data-field="character-image"]')
        ?.getAttribute('src'),
    ).toBe(record.image);
    expect(detailFieldText('character-episodes')).toContain('2 apariciones');
    expect(detailFieldText('character-episode-ids')).toContain('1, 25');
    expect(detailFieldText('character-url')).toContain(record.url);
    expect(detailFieldText('character-created')).not.toBe('');

    const links = Array.from(
      detailDialog()?.querySelectorAll<HTMLAnchorElement>('a[data-field-role="link"]') ?? [],
    );
    expect(links.length).toBe(3);
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener noreferrer');
    }
  });

  it('shows every episode field with character IDs in the detail modal', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const record = {
      ...mockEpisodes.results[0],
      characters: [
        'https://rickandmortyapi.com/api/character/1',
        'https://rickandmortyapi.com/api/character/25',
      ],
    };
    component.activeDetail.set({ resource: 'episode', record });
    fixture.detectChanges();

    expect(detailFieldText('episode-id')).toBe('1');
    expect(detailFieldText('episode-name')).toBe('Pilot');
    expect(detailFieldText('episode-air-date')).toBe('December 2, 2013');
    expect(detailFieldText('episode-code')).toBe('S01E01');
    expect(detailFieldText('episode-characters')).toContain('2 personajes');
    expect(detailFieldText('episode-character-ids')).toContain('1, 25');
    expect(detailFieldText('episode-url')).toContain(record.url);
    expect(detailFieldText('episode-created')).not.toBe('');

    const link = detailDialog()?.querySelector<HTMLAnchorElement>(
      'a[data-field-role="link"]',
    );
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer');
  });

  it('shows every location field with resident IDs in the detail modal', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const record = {
      ...mockLocations.results[0],
      residents: [
        'https://rickandmortyapi.com/api/character/1',
        'https://rickandmortyapi.com/api/character/25',
      ],
      url: 'https://rickandmortyapi.com/api/location/1',
    };
    component.activeDetail.set({ resource: 'location', record });
    fixture.detectChanges();

    expect(detailFieldText('location-id')).toBe('1');
    expect(detailFieldText('location-name')).toBe('Earth (C-137)');
    expect(detailFieldText('location-type')).toBe('Planet');
    expect(detailFieldText('location-dimension')).toBe('Dimension C-137');
    expect(detailFieldText('location-residents')).toContain('2 residentes');
    expect(detailFieldText('location-resident-ids')).toContain('1, 25');
    expect(detailFieldText('location-url')).toContain(record.url);
    expect(detailFieldText('location-created')).not.toBe('');

    const link = detailDialog()?.querySelector<HTMLAnchorElement>(
      'a[data-field-role="link"]',
    );
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer');
  });

  it('wraps every detail URL value and keeps its container shrinkable', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const expectWrappedLinks = (expected: number): void => {
      const links = Array.from(
        detailDialog()?.querySelectorAll<HTMLAnchorElement>('a[data-field-role="link"]') ?? [],
      );
      expect(links.length).toBe(expected);
      for (const link of links) {
        expect(link.classList.contains('[overflow-wrap:anywhere]')).toBe(true);
        expect(link.classList.contains('truncate')).toBe(false);
        expect(link.classList.contains('whitespace-nowrap')).toBe(false);

        const valueContainer = link.closest('dd');
        expect(valueContainer?.classList.contains('min-w-0')).toBe(true);
        expect(valueContainer?.classList.contains('truncate')).toBe(false);
        expect(valueContainer?.classList.contains('whitespace-nowrap')).toBe(false);
        expect(valueContainer?.closest('dl')?.classList.contains('min-w-0')).toBe(true);

        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noopener noreferrer');
        expect(link.classList.contains('focus-visible:ring-2')).toBe(true);
      }
    };

    component.activeDetail.set({
      resource: 'character',
      record: {
        ...mockCharacters.results[0],
        origin: {
          name: 'Earth (C-137)',
          url: 'https://rickandmortyapi.com/api/location/1',
        },
        location: {
          name: 'Citadel of Ricks',
          url: 'https://rickandmortyapi.com/api/location/3',
        },
      },
    });
    fixture.detectChanges();
    expectWrappedLinks(3);

    component.activeDetail.set({
      resource: 'episode',
      record: mockEpisodes.results[0],
    });
    fixture.detectChanges();
    expectWrappedLinks(1);

    component.activeDetail.set({
      resource: 'location',
      record: {
        ...mockLocations.results[0],
        url: 'https://rickandmortyapi.com/api/location/1',
      },
    });
    fixture.detectChanges();
    expectWrappedLinks(1);
  });

  it('renders dashes for empty fields and no links for empty URLs', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    component.activeDetail.set({
      resource: 'location',
      record: {
        ...mockLocations.results[0],
        type: '',
        dimension: '',
        created: '',
      },
    });
    fixture.detectChanges();

    expect(detailFieldText('location-type')).toBe('—');
    expect(detailFieldText('location-dimension')).toBe('—');
    expect(detailFieldText('location-created')).toBe('—');
    expect(
      detailDialog()?.querySelector('a[data-field-role="link"]') ?? null,
    ).toBeNull();
  });

  it('"delete" action opens confirmation modal and confirming removes record locally and shows summary', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    // Click "Eliminar fila 1"
    const deleteBtn = rootEl.querySelector(
      'button[aria-label="Eliminar fila 1"]',
    ) as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();
    deleteBtn.click();
    fixture.detectChanges();

    // Confirmation dialog is open
    const confirmDialog = rootEl.querySelectorAll('dialog')[1];
    expect(confirmDialog.textContent).toContain('Confirmar Eliminación');
    expect(confirmDialog.textContent).toContain('Rick Sanchez');

    // Click Eliminar button in modal
    const buttons = confirmDialog.querySelectorAll('button');
    let confirmDeleteBtn: HTMLButtonElement | null = null;
    buttons.forEach((btn) => {
      if (btn.textContent?.trim() === 'Eliminar') {
        confirmDeleteBtn = btn;
      }
    });

    expect(confirmDeleteBtn).not.toBeNull();
    confirmDeleteBtn!.click();
    fixture.detectChanges();

    // Record was removed locally
    expect(component.store.characters().length).toBe(0);
    // Audit summary banner is displayed
    expect(rootEl.textContent).toContain(
      'Registro eliminado localmente: Personaje Rick Sanchez (ID: 1)',
    );
  });

  it('formatDate formats UTC midnight-adjacent timestamps consistently in UTC', () => {
    const midnightCharacter: Character = {
      ...mockCharacters.results[0],
      id: 99,
      name: 'Midnight Rick',
      created: '2017-11-04T01:30:00.000Z',
    };
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: 1, pages: 1, next: null, prev: null },
        results: [midnightCharacter],
      }),
    );

    const utcFixture = TestBed.createComponent(AppExplorer);
    utcFixture.detectChanges();
    TestBed.flushEffects();
    utcFixture.detectChanges();

    const viewBtn = utcFixture.nativeElement.querySelector(
      'button[aria-label="Ver fila 1"]',
    ) as HTMLButtonElement;
    viewBtn.click();
    utcFixture.detectChanges();

    const detailDialog = utcFixture.nativeElement.querySelectorAll('dialog')[0];
    expect(detailDialog.textContent).toContain('4 nov 2017');
  });

  it('event log starts empty, records actionTriggered events immutably, and clears on request', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.eventLog().length).toBe(0);
    expect(rootEl.textContent).toContain('Eventos de acciones (actionTriggered)');
    expect(rootEl.textContent).toContain('Aún no se han registrado acciones sobre la tabla.');

    // Trigger "view"
    const viewBtn = rootEl.querySelector('button[aria-label="Ver fila 1"]') as HTMLButtonElement;
    viewBtn.click();
    fixture.detectChanges();

    const firstSnapshot = component.eventLog();
    expect(firstSnapshot.length).toBe(1);
    expect(firstSnapshot[0].action).toBe('view');
    expect(firstSnapshot[0].resource).toBe('character');
    expect(firstSnapshot[0].recordName).toBe('Rick Sanchez');

    // Trigger "delete"
    const deleteBtn = rootEl.querySelector(
      'button[aria-label="Eliminar fila 1"]',
    ) as HTMLButtonElement;
    deleteBtn.click();
    fixture.detectChanges();

    const secondSnapshot = component.eventLog();
    expect(secondSnapshot).not.toBe(firstSnapshot);
    expect(firstSnapshot.length).toBe(1);
    expect(secondSnapshot.length).toBe(2);
    expect(secondSnapshot[0].action).toBe('delete');

    const logList = rootEl.querySelector('ul[aria-label="Registro de eventos de acciones"]');
    expect(logList).not.toBeNull();
    expect(logList?.textContent).toContain('Personaje');
    expect(logList?.textContent).toContain('Rick Sanchez (ID: 1)');

    // Clear log
    const buttons = Array.from(rootEl.querySelectorAll('button'));
    const clearBtn = buttons.find((b) => b.textContent?.trim() === 'Limpiar registro');
    expect(clearBtn).toBeDefined();
    clearBtn!.click();
    fixture.detectChanges();

    expect(component.eventLog().length).toBe(0);
    expect(rootEl.textContent).toContain('Aún no se han registrado acciones sobre la tabla.');
  });

  it('toast has role="status" pre-mounted, auto-dismisses after 8s, pauses on hover/focus, and supports Deshacer', () => {
    vi.useFakeTimers();
    try {
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const statusRegion = rootEl.querySelector('[role="status"]') as HTMLElement;
      expect(statusRegion).not.toBeNull();
      expect(statusRegion.textContent?.trim()).toBe('');

      // Delete row 1
      (rootEl.querySelector('button[aria-label="Eliminar fila 1"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      const confirmDialog = rootEl.querySelectorAll('dialog')[1];
      const confirmBtn = Array.from(confirmDialog.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Eliminar',
      );
      confirmBtn!.click();
      fixture.detectChanges();

      expect(component.store.characters().length).toBe(0);
      expect(statusRegion.textContent).toContain('Deshacer');

      // Advance 4s (halfway): still visible
      vi.advanceTimersByTime(4000);
      fixture.detectChanges();
      expect(component.activeToast()).not.toBeNull();

      // Hover pauses timer
      statusRegion.dispatchEvent(new Event('mouseenter'));
      vi.advanceTimersByTime(10000);
      fixture.detectChanges();
      expect(component.activeToast()).not.toBeNull();

      // Mouseleave resumes remaining ~4s
      statusRegion.dispatchEvent(new Event('mouseleave'));
      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(component.activeToast()).not.toBeNull();

      // Focus pauses timer
      statusRegion.dispatchEvent(new Event('focusin'));
      vi.advanceTimersByTime(5000);
      fixture.detectChanges();
      expect(component.activeToast()).not.toBeNull();

      // Click Deshacer restores item and closes toast
      const undoBtn = Array.from(statusRegion.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Deshacer',
      );
      undoBtn!.click();
      fixture.detectChanges();

      expect(component.store.characters().length).toBe(1);
      expect(component.activeToast()).toBeNull();

      // Delete again and verify auto-dismiss after full 8s
      (rootEl.querySelector('button[aria-label="Eliminar fila 1"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      const confirmBtn2 = Array.from(
        rootEl.querySelectorAll('dialog')[1].querySelectorAll('button'),
      ).find((b) => b.textContent?.trim() === 'Eliminar');
      confirmBtn2!.click();
      fixture.detectChanges();

      vi.advanceTimersByTime(8000);
      fixture.detectChanges();
      expect(component.activeToast()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('deleting another record with toast visible replaces the toast', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    // Trigger toast for character 1
    (rootEl.querySelector('button[aria-label="Eliminar fila 1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const confirmBtn = Array.from(
      rootEl.querySelectorAll('dialog')[1].querySelectorAll('button'),
    ).find((b) => b.textContent?.trim() === 'Eliminar');
    confirmBtn!.click();
    fixture.detectChanges();

    expect(component.activeToast()?.recordId).toBe(1);
    expect(component.activeToast()?.recordName).toBe('Rick Sanchez');

    // Manually trigger a second deletion action (e.g. for Morty ID 2)
    component['showDeleteToast']('character', 2, 'Morty Smith');
    fixture.detectChanges();

    expect(component.activeToast()?.recordId).toBe(2);
    expect(component.activeToast()?.recordName).toBe('Morty Smith');
  });

  it('changing resource closes the toast', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    // Delete row 1 to open toast
    (rootEl.querySelector('button[aria-label="Eliminar fila 1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const confirmBtn = Array.from(
      rootEl.querySelectorAll('dialog')[1].querySelectorAll('button'),
    ).find((b) => b.textContent?.trim() === 'Eliminar');
    confirmBtn!.click();
    fixture.detectChanges();

    expect(component.activeToast()).not.toBeNull();

    // Change resource via onResourceChange
    component['onResourceChange']({ label: 'Episodios', value: 'episode' });
    fixture.detectChanges();

    expect(component.activeToast()).toBeNull();
  });

  it('places Recurso, Filtro de Estado and Buscar por nombre in one responsive filter bar', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const selects = Array.from(
      rootEl.querySelectorAll<HTMLElement>('ui-select'),
    );
    const resourceSelect = selects.find(
      (select) => select.querySelector('label')?.textContent?.trim() === 'Recurso',
    );
    const statusSelect = selects.find(
      (select) =>
        select.querySelector('label')?.textContent?.trim() === 'Filtro de Estado',
    );
    const searchRegion = rootEl.querySelector<HTMLElement>('[role="search"]');
    const filterBar = resourceSelect?.parentElement?.parentElement ?? null;

    expect(resourceSelect).toBeDefined();
    expect(statusSelect).toBeDefined();
    expect(searchRegion).not.toBeNull();
    expect(filterBar?.contains(resourceSelect ?? null)).toBe(true);
    expect(filterBar?.contains(statusSelect ?? null)).toBe(true);
    expect(filterBar?.contains(searchRegion ?? null)).toBe(true);
    expect(filterBar?.classList.contains('flex')).toBe(true);
    expect(filterBar?.classList.contains('flex-col')).toBe(true);
    expect(filterBar?.classList.contains('gap-3')).toBe(true);
    expect(filterBar?.classList.contains('lg:flex-row')).toBe(true);
    expect(filterBar?.classList.contains('lg:items-end')).toBe(true);
    expect(searchRegion?.classList.contains('min-w-0')).toBe(true);
    expect(searchRegion?.classList.contains('flex-1')).toBe(true);
  });

  it('focuses Recurso, Filtro de Estado and Buscar por nombre in DOM order', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const controls = Array.from(
      rootEl.querySelectorAll<HTMLElement>('select, input[type="search"]'),
    );
    const labels = controls.map(
      (control) =>
        rootEl.querySelector<HTMLElement>(`label[for="${control.id}"]`)?.textContent?.trim(),
    );

    expect(labels).toEqual([
      'Recurso',
      'Filtro de Estado',
      'Buscar por nombre',
    ]);
  });

  it('shows an aria-hidden magnifier inside the search field', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const searchRegion = rootEl.querySelector('[role="search"]');
    const magnifier = searchRegion?.querySelector('svg[aria-hidden="true"]');
    const input = searchRegion?.querySelector('input[type="search"]');

    expect(magnifier).not.toBeNull();
    expect(magnifier?.getAttribute('aria-hidden')).toBe('true');
    expect(input?.classList.contains('pl-10')).toBe(true);
  });

  it('renders native search input inside role="search" and displays contextual empty message when no results found', () => {
    vi.useFakeTimers();
    try {
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const searchRegion = rootEl.querySelector('[role="search"]');
      expect(searchRegion).not.toBeNull();

      const label = searchRegion?.querySelector('label');
      expect(label?.textContent?.trim()).toBe('Buscar por nombre');

      const input = searchRegion?.querySelector('input[type="search"]') as HTMLButtonElement | null;
      expect(input).not.toBeNull();

      // Mock empty search results
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 0, pages: 0, next: null, prev: null },
          results: [],
        }),
      );

      component.store.setSearch('xyz');
      vi.advanceTimersByTime(400);
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(rootEl.textContent).toContain('Sin resultados para «xyz».');
    } finally {
      vi.useRealTimers();
    }
  });

  it('emptyMessage uses confirmed searchQuery, not raw searchInput during debounce', () => {
    vi.useFakeTimers();
    try {
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      // Mock empty initial results so table displays emptyMessage
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 0, pages: 0, next: null, prev: null },
          results: [],
        }),
      );

      // User types in search input
      component.onSearchInput({ target: { value: 'morty-in-progress' } } as unknown as Event);
      fixture.detectChanges();
      TestBed.flushEffects();

      // searchInput signal has the raw text immediately
      expect(component.store.searchInput()).toBe('morty-in-progress');
      // But debounce of 400ms has not elapsed, so searchQuery is still empty
      expect(component.store.searchQuery()).toBe('');

      // emptyMessage must NOT display raw searchInput during typing
      expect(component.emptyMessage()).toBe('No hay resultados.');
      expect(component.emptyMessage()).not.toContain('morty-in-progress');

      // Now let 400ms debounce elapse
      vi.advanceTimersByTime(400);
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      // After debounce, searchQuery is confirmed
      expect(component.store.searchQuery()).toBe('morty-in-progress');
      expect(component.emptyMessage()).toBe('Sin resultados para «morty-in-progress».');
    } finally {
      vi.useRealTimers();
    }
  });

  it('10) El foco pasa al botón opuesto al llegar al extremo (prevención trampa de foco)', async () => {
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: 2, pages: 2, next: null, prev: null },
        results: [mockCharacters.results[0]],
      }),
    );

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const nav = rootEl.querySelector('nav[aria-label="Paginación"]');
    expect(nav).not.toBeNull();

    const prevNativeBtn = component.prevBtnWrapper()?.nativeElement.querySelector('button');
    const nextNativeBtn = component.nextBtnWrapper()?.nativeElement.querySelector('button');
    expect(prevNativeBtn).not.toBeNull();
    expect(nextNativeBtn).not.toBeNull();

    // At page 1 of 2: prev is disabled, next is enabled
    expect(prevNativeBtn?.disabled).toBe(true);
    expect(nextNativeBtn?.disabled).toBe(false);

    // 1 -> 2: Clicking Siguiente advances to page 2 (last page)
    component.onNextPage();
    // Angular renders the new state; afterNextRender executes after DOM update
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(component.store.page()).toBe(2);
    expect(prevNativeBtn?.disabled).toBe(false);
    expect(nextNativeBtn?.disabled).toBe(true);
    expect(document.activeElement).toBe(prevNativeBtn);

    // 2 -> 1: Now clicking Anterior advances back to page 1 (first page)
    component.onPrevPage();
    // Angular renders the new state; afterNextRender executes after DOM update
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(component.store.page()).toBe(1);
    expect(prevNativeBtn?.disabled).toBe(true);
    expect(nextNativeBtn?.disabled).toBe(false);
    expect(document.activeElement).toBe(nextNativeBtn);
  });

  describe('Extra 6: Custom cell templates in explorer table', () => {
    it('renders hidden records notification when hiddenCount > 0 and hides it when 0', () => {
      // Initially 0 hidden
      expect(rootEl.querySelector('[role="note"]')).toBeNull();

      // Mock character deletion or simulate hidden count > 0 in store
      component.store['_deletedByResource'].update((prev) => ({
        ...prev,
        character: new Set([1]),
      }));
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const note = rootEl.querySelector('[role="note"]');
      expect(note).not.toBeNull();
      expect(note?.textContent).toContain('1 registro oculto localmente');
    });

    it('character table renders name cell with img[alt=""] and text, and status cell with StatusBadge in Spanish', () => {
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const tableEl = rootEl.querySelector('ui-table');
      expect(tableEl).not.toBeNull();

      // Check name cell: avatar image + name text
      const img = tableEl?.querySelector('tbody tr td img') as HTMLImageElement | null;
      expect(img).not.toBeNull();
      expect(img?.getAttribute('alt')).toBe('');
      expect(img?.getAttribute('width')).toBe('32');
      expect(img?.getAttribute('height')).toBe('32');
      expect(img?.getAttribute('loading')).toBe('lazy');
      expect(img?.getAttribute('src')).toBe('https://rickandmortyapi.com/api/character/avatar/1.jpeg');

      // Check status cell: app-status-badge rendered with localized text
      const badge = tableEl?.querySelector('app-status-badge');
      expect(badge).not.toBeNull();
      expect(badge?.textContent).toContain('Vivo');
      // Has aria-hidden dot indicator
      const dot = badge?.querySelector('[aria-hidden="true"]');
      expect(dot).not.toBeNull();
    });

    it('episodes and locations tables remain plain text without templates', () => {
      // Switch to episodes
      component['onResourceChange']({ label: 'Episodios', value: 'episode' });
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const episodeTable = rootEl.querySelector('ui-table');
      expect(episodeTable).not.toBeNull();
      expect(episodeTable?.querySelector('app-status-badge')).toBeNull();
      expect(episodeTable?.querySelector('tbody tr td img')).toBeNull();

      // Switch to locations
      component['onResourceChange']({ label: 'Ubicaciones', value: 'location' });
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const locationTable = rootEl.querySelector('ui-table');
      expect(locationTable).not.toBeNull();
      expect(locationTable?.querySelector('app-status-badge')).toBeNull();
      expect(locationTable?.querySelector('tbody tr td img')).toBeNull();
    });
  });

  describe('Extra 7: Character grid view mode', () => {
    it('view selector toggles between table and grid, rendering ui-card and hiding ui-table', () => {
      // Provide 2 mock characters so we can verify multiple cards
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 2, pages: 1, next: null, prev: null },
          results: [
            mockCharacters.results[0],
            { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', species: 'Human' },
          ],
        }),
      );

      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const viewGroup = rootEl.querySelector('[role="group"][aria-label="Modo de visualización"]');
      expect(viewGroup).not.toBeNull();

      const buttons = viewGroup?.querySelectorAll('button');
      expect(buttons?.length).toBe(2);
      const tableBtn = buttons?.[0];
      const gridBtn = buttons?.[1];

      // Initial: table mode
      expect(tableBtn?.getAttribute('aria-pressed')).toBe('true');
      expect(gridBtn?.getAttribute('aria-pressed')).toBe('false');
      expect(rootEl.querySelector('ui-table')).not.toBeNull();
      expect(rootEl.querySelector('ul[role="list"]')).toBeNull();

      // Click grid button
      gridBtn?.click();
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(tableBtn?.getAttribute('aria-pressed')).toBe('false');
      expect(gridBtn?.getAttribute('aria-pressed')).toBe('true');
      expect(rootEl.querySelector('ui-table')).toBeNull();

      const cardList = rootEl.querySelector('ul[role="list"]');
      expect(cardList).not.toBeNull();
      const cards = cardList?.querySelectorAll('ui-card');
      expect(cards?.length).toBe(2);

      // Verify card elements: img with alt="", status badge, and title
      const firstCard = cards?.[0];
      expect(firstCard?.textContent).toContain('Rick Sanchez');
      expect(firstCard?.textContent).toContain('Human');
      const img = firstCard?.querySelector('img');
      expect(img?.getAttribute('alt')).toBe('');
      expect(img?.getAttribute('loading')).toBe('lazy');
      const badge = firstCard?.querySelector('app-status-badge');
      expect(badge?.textContent).toContain('Vivo');

      // Click table button to switch back
      tableBtn?.click();
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(rootEl.querySelector('ui-table')).not.toBeNull();
      expect(rootEl.querySelector('ul[role="list"]')).toBeNull();
    });

    it('card "Ver" button opens detail modal and records in event log', () => {
      // Switch to grid mode
      component.characterViewMode.set('grid');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const firstCard = rootEl.querySelectorAll('ui-card')[0];
      const viewBtn = Array.from(firstCard.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Ver',
      );
      expect(viewBtn).toBeDefined();

      viewBtn!.click();
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      // Modal open with character 1
      expect(component.activeDetail()?.record.id).toBe(1);
      expect(component.activeDetail()?.record.name).toBe('Rick Sanchez');

      // Recorded in event log
      const logs = component.eventLog();
      expect(logs.length).toBe(1);
      expect(logs[0].action).toBe('view');
      expect(logs[0].recordId).toBe(1);
      expect(logs[0].recordName).toBe('Rick Sanchez');
    });

    it('card "Eliminar" button opens confirmation modal, confirms, and shows delete toast', () => {
      // Provide 2 mock characters
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 2, pages: 1, next: null, prev: null },
          results: [
            mockCharacters.results[0],
            { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', species: 'Human' },
          ],
        }),
      );

      // Switch to grid mode
      component.characterViewMode.set('grid');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const firstCard = rootEl.querySelectorAll('ui-card')[0];
      const deleteBtn = Array.from(firstCard.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Eliminar',
      );
      expect(deleteBtn).toBeDefined();

      deleteBtn!.click();
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      // Record to delete set
      expect(component.recordToDelete()?.record.id).toBe(1);

      // Confirm delete in modal
      const confirmBtn = Array.from(
        rootEl.querySelectorAll('dialog')[1].querySelectorAll('button'),
      ).find((b) => b.textContent?.trim() === 'Eliminar');
      expect(confirmBtn).toBeDefined();
      confirmBtn!.click();
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      // Deleted record is hidden from grid
      const cardsAfter = rootEl.querySelectorAll('ui-card');
      expect(cardsAfter.length).toBe(1);
      expect(cardsAfter[0].textContent).toContain('Morty Smith');

      // Toast displayed
      expect(component.activeToast()).not.toBeNull();
      expect(component.activeToast()?.recordId).toBe(1);
      expect(component.activeToast()?.recordName).toBe('Rick Sanchez');
    });

    it('locally deleted characters do not appear in grid view', () => {
      // Provide 2 mock characters
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 2, pages: 1, next: null, prev: null },
          results: [
            mockCharacters.results[0],
            { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', species: 'Human' },
          ],
        }),
      );

      // Delete character 1 in store
      component.store['_deletedByResource'].update((prev) => ({
        ...prev,
        character: new Set([1]),
      }));

      // Switch to grid mode
      component.characterViewMode.set('grid');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const cards = rootEl.querySelectorAll('ui-card');
      expect(cards.length).toBe(1);
      expect(cards[0].textContent).toContain('Morty Smith');
      expect(cards[0].textContent).not.toContain('Rick Sanchez');
    });

    it('changing resource resets view mode to table and hides the view selector', () => {
      // Switch to grid mode in character resource
      component.characterViewMode.set('grid');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(component.characterViewMode()).toBe('grid');

      // Switch resource to episode
      component['onResourceChange']({ label: 'Episodios', value: 'episode' });
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      // View mode reverted to table
      expect(component.characterViewMode()).toBe('table');

      // View selector hidden in episodes
      const viewGroup = rootEl.querySelector('[role="group"][aria-label="Modo de visualización"]');
      expect(viewGroup).toBeNull();
    });

    it('view mode is preserved when paginating, searching, or filtering status', () => {
      // Mock API returning 2 pages
      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 4, pages: 2, next: null, prev: null },
          results: [
            mockCharacters.results[0],
            { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', species: 'Human' },
          ],
        }),
      );

      // Start in character resource and switch to grid
      component.characterViewMode.set('grid');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(component.characterViewMode()).toBe('grid');

      // 1. Paginating does NOT reset to table
      component.store.nextPage();
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(component.characterViewMode()).toBe('grid');

      // 2. Searching does NOT reset to table
      component.store.setSearch('rick');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(component.characterViewMode()).toBe('grid');

      // 3. Changing status filter does NOT reset to table
      component.store.selectStatus('alive');
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      expect(component.characterViewMode()).toBe('grid');
    });

    it('loading, error, and empty states in grid view behave consistently with table', () => {
      vi.useFakeTimers();
      try {
        component.characterViewMode.set('grid');

        // 1. Loading state: skeleton grid
        mockApiService.getCharacters.mockReturnValue(NEVER);
        component.store.selectStatus('alive');
        fixture.detectChanges();
        TestBed.flushEffects();
        fixture.detectChanges();

        expect(rootEl.querySelector('[aria-label="Cargando personajes"]')).not.toBeNull();
        expect(rootEl.querySelector('.animate-pulse')).not.toBeNull();

        // 2. Error state
        mockApiService.getCharacters.mockReturnValue(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 500,
                statusText: 'Internal Server Error',
              }),
          ),
        );
        component.store.selectStatus('dead');
        fixture.detectChanges();
        TestBed.flushEffects();
        exhaustTransientRetries();
        fixture.detectChanges();

        const alertEl = rootEl.querySelector('[role="alert"]');
        expect(alertEl).not.toBeNull();
        expect(alertEl?.textContent).toContain('Error del servidor (500)');

        // 3. Empty state
        mockApiService.getCharacters.mockReturnValue(
          of({
            info: { count: 0, pages: 0, next: null, prev: null },
            results: [],
          }),
        );
        component.store.selectStatus('unknown');
        fixture.detectChanges();
        TestBed.flushEffects();
        fixture.detectChanges();

        expect(rootEl.textContent).toContain('No hay personajes con estado "unknown".');
      } finally {
        vi.useRealTimers();
      }
    });

    describe('Viewport-responsive default view mode (<640px)', () => {
      const originalMatchMedia = window.matchMedia;

      afterEach(() => {
        window.matchMedia = originalMatchMedia;
      });

      it('viewport estrecho (<640px) arranca en "grid"', () => {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
          matches: query === '(max-width: 639.98px)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }));

        const narrowFixture = TestBed.createComponent(AppExplorer);
        narrowFixture.detectChanges();
        TestBed.flushEffects();

        expect(narrowFixture.componentInstance.characterViewMode()).toBe('grid');
      });

      it('viewport ancho (>=640px) arranca en "table"', () => {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }));

        const wideFixture = TestBed.createComponent(AppExplorer);
        wideFixture.detectChanges();
        TestBed.flushEffects();

        expect(wideFixture.componentInstance.characterViewMode()).toBe('table');
      });

      it('sin matchMedia (entorno restringido/SSR) arranca en "table" de forma segura', () => {
        // @ts-expect-error simulating environment without matchMedia
        delete window.matchMedia;

        const safeFixture = TestBed.createComponent(AppExplorer);
        safeFixture.detectChanges();
        TestBed.flushEffects();

        expect(safeFixture.componentInstance.characterViewMode()).toBe('table');
      });

      it('en viewport estrecho (<640px), cambiar de recurso y volver a Personajes restaura "grid" (modo inicial), no "table"', () => {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
          matches: query === '(max-width: 639.98px)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }));

        const narrowFixture = TestBed.createComponent(AppExplorer);
        narrowFixture.detectChanges();
        TestBed.flushEffects();

        const comp = narrowFixture.componentInstance;
        expect(comp.characterViewMode()).toBe('grid');

        // Usuario cambia manualmente a tabla en personajes
        comp.characterViewMode.set('table');
        expect(comp.characterViewMode()).toBe('table');

        // Cambia de recurso a Episodios y luego regresa a Personajes
        comp['onResourceChange']({ label: 'Episodios', value: 'episode' });
        narrowFixture.detectChanges();
        TestBed.flushEffects();

        comp['onResourceChange']({ label: 'Personajes', value: 'character' });
        narrowFixture.detectChanges();
        TestBed.flushEffects();

        // En viewport estrecho, el modo restaurado debe ser su modo inicial ('grid')
        expect(comp.characterViewMode()).toBe('grid');
      });
    });
  });

  it('status badges use raw API status styles in table and grid views', () => {
    const characters: Character[] = [
      { ...mockCharacters.results[0], status: 'Alive' },
      { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', status: 'Dead' },
      { ...mockCharacters.results[0], id: 3, name: 'Summer Smith', status: 'unknown' },
    ];
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: characters.length, pages: 1, next: null, prev: null },
        results: characters,
      }),
    );

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const assertBadgeStyles = (scope: Element): void => {
      const badges = scope.querySelectorAll('app-status-badge');
      expect(badges.length).toBe(3);

      const alive = badges[0];
      const dead = badges[1];
      const unknown = badges[2];

      expect(alive.querySelector('span')?.className).toContain('text-primary');
      expect(alive.querySelector('[aria-hidden="true"]')?.className).toContain('bg-primary');
      expect(dead.querySelector('span')?.className).toContain('text-danger-fg');
      expect(dead.querySelector('[aria-hidden="true"]')?.className).toContain('bg-danger-fg');
      expect(unknown.querySelector('span')?.className).toContain('text-on-surface-muted');
    };

    const tableScope = rootEl.querySelector('ui-table');
    expect(tableScope).not.toBeNull();
    assertBadgeStyles(tableScope as Element);

    component.characterViewMode.set('grid');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const gridScope = rootEl.querySelector('ul[role="list"]');
    expect(gridScope).not.toBeNull();
    assertBadgeStyles(gridScope as Element);
  });

  it('table avatars use ring classes from the raw character status', () => {
    const characters: Character[] = [
      { ...mockCharacters.results[0], status: 'Alive' },
      { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', status: 'Dead' },
      { ...mockCharacters.results[0], id: 3, name: 'Summer Smith', status: 'unknown' },
    ];
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: characters.length, pages: 1, next: null, prev: null },
        results: characters,
      }),
    );

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const images = rootEl.querySelectorAll('ui-table img');
    expect(images.length).toBe(3);
    expect(images[0].classList.contains('ring-primary')).toBe(true);
    expect(images[1].classList.contains('ring-danger-fg')).toBe(true);
    expect(images[2].classList.contains('ring-on-surface-muted')).toBe(true);
    expect(images[0].classList.contains('ring-2')).toBe(true);
    expect(images[0].classList.contains('ring-offset-2')).toBe(true);
    expect(images[0].classList.contains('ring-offset-surface')).toBe(true);
  });

  it('grid avatars use ring classes from the raw character status', () => {
    const characters: Character[] = [
      { ...mockCharacters.results[0], status: 'Alive' },
      { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', status: 'Dead' },
      { ...mockCharacters.results[0], id: 3, name: 'Summer Smith', status: 'unknown' },
    ];
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: characters.length, pages: 1, next: null, prev: null },
        results: characters,
      }),
    );

    component.characterViewMode.set('grid');
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const images = rootEl.querySelectorAll('ul[role="list"] img');
    expect(images.length).toBe(3);
    expect(images[0].classList.contains('ring-primary')).toBe(true);
    expect(images[1].classList.contains('ring-danger-fg')).toBe(true);
    expect(images[2].classList.contains('ring-on-surface-muted')).toBe(true);
    expect(images[0].classList.contains('ring-2')).toBe(true);
    expect(images[0].classList.contains('ring-offset-2')).toBe(true);
    expect(images[0].classList.contains('ring-offset-surface')).toBe(true);
  });

  it('detail modal avatar uses the ring class from the raw character status', () => {
    const characters: Character[] = [
      { ...mockCharacters.results[0], status: 'Alive' },
      { ...mockCharacters.results[0], id: 2, name: 'Morty Smith', status: 'Dead' },
      { ...mockCharacters.results[0], id: 3, name: 'Summer Smith', status: 'unknown' },
    ];
    const expectedClasses = ['ring-primary', 'ring-danger-fg', 'ring-on-surface-muted'];

    characters.forEach((character, index) => {
      component.activeDetail.set({ resource: 'character', record: character });
      fixture.detectChanges();

      const dialog = rootEl.querySelector('dialog');
      expect(dialog).not.toBeNull();
      const img = dialog?.querySelector('img');
      expect(img?.classList.contains(expectedClasses[index])).toBe(true);
      expect(img?.classList.contains('ring-2')).toBe(true);
      expect(img?.classList.contains('ring-offset-2')).toBe(true);
      expect(img?.classList.contains('ring-offset-surface')).toBe(true);

      const closeButton = dialog?.querySelector('ui-button button');
      expect(closeButton).not.toBeNull();
      closeButton?.dispatchEvent(new Event('click'));
      fixture.detectChanges();
    });
  });

  it('shows the live response total next to the results heading', () => {
    mockApiService.getCharacters.mockReturnValue(
      of({
        info: { count: 107, pages: 2, next: null, prev: null },
        results: mockCharacters.results,
      }),
    );

    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const heading = rootEl.querySelectorAll('h2')[0];
    expect(heading.textContent).toContain('Personajes');
    expect(heading.textContent).toContain('107');
    expect(heading.querySelector('.sr-only')?.textContent?.trim()).toBe('resultados');
  });

  it('shows 0 next to the heading after an empty search', () => {
    vi.useFakeTimers();
    try {
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      mockApiService.getCharacters.mockReturnValue(
        of({
          info: { count: 0, pages: 0, next: null, prev: null },
          results: [],
        }),
      );
      component.store.setSearch('xyz');
      vi.advanceTimersByTime(400);
      fixture.detectChanges();
      TestBed.flushEffects();
      fixture.detectChanges();

      const heading = rootEl.querySelectorAll('h2')[0];
      expect(heading.textContent).toContain('Personajes');
      expect(heading.textContent).toContain('0');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not show a number in the heading while the response is in error', () => {
    mockApiService.getCharacters.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            statusText: 'Internal Server Error',
          }),
      ),
    );

    const errorFixture = TestBed.createComponent(AppExplorer);
    errorFixture.detectChanges();
    TestBed.flushEffects();
    errorFixture.detectChanges();

    const errorRoot: HTMLElement = errorFixture.nativeElement;
    const heading = errorRoot.querySelectorAll('h2')[0];
    expect(heading.textContent).not.toMatch(/\d/);
  });

  it('updates the heading title and total when the resource changes', () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const initialHeading = rootEl.querySelectorAll('h2')[0];
    expect(initialHeading.textContent).toContain('Personajes');
    expect(initialHeading.textContent).toMatch(/Personajes\s*1\b/);

    mockApiService.getEpisodes.mockReturnValue(
      of({
        info: { count: 51, pages: 1, next: null, prev: null },
        results: mockEpisodes.results,
      }),
    );
    component['onResourceChange']({ label: 'Episodios', value: 'episode' });
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();

    const heading = rootEl.querySelectorAll('h2')[0];
    expect(heading.textContent).toContain('Episodios');
    expect(heading.textContent).toMatch(/Episodios\s*51\b/);
    expect(heading.textContent).not.toContain('Personajes');
  });

  it('does not show a number in the heading while the response has not emitted', () => {
    mockApiService.getCharacters.mockReturnValue(NEVER);

    const loadingFixture = TestBed.createComponent(AppExplorer);
    loadingFixture.detectChanges();
    TestBed.flushEffects();
    loadingFixture.detectChanges();

    const loadingRoot: HTMLElement = loadingFixture.nativeElement;
    expect(loadingRoot.querySelectorAll('h2')[0].textContent).not.toMatch(/\d/);
  });
});
