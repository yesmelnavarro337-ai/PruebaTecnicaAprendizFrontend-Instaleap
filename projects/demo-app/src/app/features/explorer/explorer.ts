import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import {
  SelectOption,
  TableAction,
  TableColumn,
  UiButton,
  UiCard,
  UiSelect,
  UiTable,
} from '@instaleap/ui-lib';
import { Character, CharacterStatus } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';
import { ResourceType } from '../../core/models/api.model';
import { idFromUrl } from '../../core/utils/resource-id';
import { AppModal } from '../../shared/modal/modal';
import { ResourceIcon } from '../../shared/resource-icon/resource-icon';
import {
  StatusBadge,
  statusFilterDotClasses,
  statusRingClasses,
} from '../../shared/status-badge/status-badge';
import { ExplorerStore } from './explorer.store';
import {
  CHARACTER_COLUMNS,
  EPISODE_COLUMNS,
  GENDER_LABELS,
  isResourceType,
  isStatusFilter,
  LOCATION_COLUMNS,
  RESOURCE_OPTIONS,
  STATUS_FILTER_OPTIONS,
  STATUS_LABELS,
} from './resource-config';

/**
 * Strongly typed discriminated union representing the currently active entity detail.
 */
export type ActiveDetail =
  | { readonly resource: 'character'; readonly record: Character }
  | { readonly resource: 'episode'; readonly record: Episode }
  | { readonly resource: 'location'; readonly record: Location };

/**
 * Immutable entry recorded whenever UiTable emits actionTriggered.
 */
export interface ExplorerEventLogEntry {
  readonly id: number;
  readonly timestamp: string;
  readonly resource: ResourceType;
  readonly action: 'view' | 'delete';
  readonly recordId: number;
  readonly recordName: string;
}

/**
 * State for the undoable local-deletion toast notification.
 */
export interface DeleteToastState {
  readonly resource: ResourceType;
  readonly recordId: number;
  readonly recordName: string;
  readonly message: string;
}

const TOAST_DURATION_MS = 8000;

const RESOURCE_SINGULAR_LABELS: Readonly<Record<ResourceType, string>> = {
  character: 'Personaje',
  episode: 'Episodio',
  location: 'Ubicación',
};

/**
 * Functional Rick and Morty Explorer component.
 * Integrates UiSelect, UiTable, UiCard and UiButton from @instaleap/ui-lib,
 * powered strictly by ExplorerStore with OnPush change detection.
 */
@Component({
  selector: 'app-explorer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExplorerStore],
  imports: [UiSelect, UiTable, UiCard, UiButton, AppModal, StatusBadge, ResourceIcon],
  template: `
    <div class="space-y-6">
      <!-- Global API totals: shown just below the hero subtitle -->
      <div class="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-3" role="group" aria-label="Recurso y totales de la API">
        <button
          type="button"
          [attr.aria-pressed]="store.resource() === 'character'"
          (click)="onResourceChange({ label: 'Personajes', value: 'character' })"
          class="flex min-h-[44px] flex-col items-center gap-1 rounded-xl border border-border px-2 py-3 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:flex-row sm:gap-3 sm:px-4 sm:text-left"
          [class]="store.resource() === 'character'
            ? 'bg-primary text-on-primary shadow hover:bg-primary-hover'
            : 'bg-surface-muted/60 text-on-surface-muted hover:bg-primary/10 hover:text-primary'"
        >
          <div
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            [class]="store.resource() === 'character' ? 'bg-primary text-on-primary' : 'bg-primary/10 text-primary'"
          >
            <app-resource-icon [resource]="'character'" />
          </div>
          <div class="flex flex-col">
            <span class="font-display text-xl sm:text-2xl" [class]="store.resource() === 'character' ? 'text-on-primary' : 'text-on-surface'">{{ store.counts().character !== null ? store.counts().character : '—' }}</span>
            <span class="text-xs sm:uppercase sm:tracking-wide" [class]="store.resource() === 'character' ? 'text-on-primary' : 'text-on-surface-muted'">Personajes</span>
          </div>
        </button>
        <button
          type="button"
          [attr.aria-pressed]="store.resource() === 'episode'"
          (click)="onResourceChange({ label: 'Episodios', value: 'episode' })"
          class="flex min-h-[44px] flex-col items-center gap-1 rounded-xl border border-border px-2 py-3 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:flex-row sm:gap-3 sm:px-4 sm:text-left"
          [class]="store.resource() === 'episode'
            ? 'bg-primary text-on-primary shadow hover:bg-primary-hover'
            : 'bg-surface-muted/60 text-on-surface-muted hover:bg-primary/10 hover:text-primary'"
        >
          <div
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            [class]="store.resource() === 'episode' ? 'bg-primary text-on-primary' : 'bg-primary/10 text-primary'"
          >
            <app-resource-icon [resource]="'episode'" />
          </div>
          <div class="flex flex-col">
            <span class="font-display text-xl sm:text-2xl" [class]="store.resource() === 'episode' ? 'text-on-primary' : 'text-on-surface'">{{ store.counts().episode !== null ? store.counts().episode : '—' }}</span>
            <span class="text-xs sm:uppercase sm:tracking-wide" [class]="store.resource() === 'episode' ? 'text-on-primary' : 'text-on-surface-muted'">Episodios</span>
          </div>
        </button>
        <button
          type="button"
          [attr.aria-pressed]="store.resource() === 'location'"
          (click)="onResourceChange({ label: 'Ubicaciones', value: 'location' })"
          class="flex min-h-[44px] flex-col items-center gap-1 rounded-xl border border-border px-2 py-3 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:flex-row sm:gap-3 sm:px-4 sm:text-left"
          [class]="store.resource() === 'location'
            ? 'bg-primary text-on-primary shadow hover:bg-primary-hover'
            : 'bg-surface-muted/60 text-on-surface-muted hover:bg-primary/10 hover:text-primary'"
        >
          <div
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            [class]="store.resource() === 'location' ? 'bg-primary text-on-primary' : 'bg-primary/10 text-primary'"
          >
            <app-resource-icon [resource]="'location'" />
          </div>
          <div class="flex flex-col">
            <span class="font-display text-xl sm:text-2xl" [class]="store.resource() === 'location' ? 'text-on-primary' : 'text-on-surface'">{{ store.counts().location !== null ? store.counts().location : '—' }}</span>
            <span class="text-xs sm:uppercase sm:tracking-wide" [class]="store.resource() === 'location' ? 'text-on-primary' : 'text-on-surface-muted'">Ubicaciones</span>
          </div>
        </button>
      </div>

      <!-- Controls bar: glass panel with alpha >= 0.92, backdrop blur and strong border -->
      <section class="rounded-2xl border border-border bg-surface-muted/[0.92] p-5 sm:p-6 shadow-2xl backdrop-blur-xl">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-end">
          <!-- Resource selection -->
          <div class="min-w-0 lg:w-56">
            <ui-select
              label="Recurso"
              placeholder="Seleccione recurso"
              [options]="resourceOptions"
              [value]="store.resource()"
              (selectionChange)="onResourceChange($event)"
            />
          </div>

          <!-- Status filter -->
          <div class="relative min-w-0 shrink-0 lg:w-56">
            <div class="relative [&_select]:h-10 [&_select]:pl-9">
              <ui-select
                label="Filtro de Estado"
                placeholder="Todos los estados"
                [options]="statusFilterOptions"
                [value]="store.statusFilter()"
                [disabled]="!store.statusFilterEnabled()"
                (selectionChange)="onStatusChange($event)"
              />
              <span
                aria-hidden="true"
                class="pointer-events-none absolute bottom-5 left-3 z-10 h-2.5 w-2.5 translate-y-1/2 rounded-full {{ statusFilterDotClasses(store.statusFilter()) }}"
                [class.opacity-50]="!store.statusFilterEnabled()"
              ></span>
            </div>
          </div>

          <!-- Search by name: Accessible native search input within role="search" -->
          <div role="search" class="min-w-0 flex-1">
            <label for="search-input" class="block text-xs font-semibold text-on-surface mb-1.5 font-sans">
              Buscar por nombre
            </label>
            <div class="relative w-full">
              <svg
                class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke-width="2"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="m20.25 20.25-4.7-4.7m2.45-6.05a8.25 8.25 0 1 1-16.5 0 8.25 8.25 0 0 1 16.5 0Z" />
              </svg>
              <input
                id="search-input"
                type="search"
                [placeholder]="searchPlaceholder()"
                [value]="store.searchInput()"
                (input)="onSearchInput($event)"
                class="h-10 w-full rounded-xl border border-border-strong bg-surface pl-10 pr-4 py-2 text-sm text-on-surface placeholder:text-on-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-transparent"
              />
            </div>
          </div>
        </div>

        @if (!store.statusFilterEnabled()) {
          <p id="status-filter-hint" role="note" class="mt-2 text-xs text-on-surface-muted">
            El filtro de estado solo está disponible para Personajes.
          </p>
        }
      </section>

      <!-- Accessible Toast Region: role="status" always mounted in DOM before content -->
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        class="fixed bottom-4 right-4 z-40 max-w-md"
        (mouseenter)="onToastMouseEnter()"
        (mouseleave)="onToastMouseLeave()"
        (focusin)="onToastFocusIn()"
        (focusout)="onToastFocusOut($event)"
      >
        @if (activeToast(); as toast) {
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-strong bg-surface-muted/95 p-4 text-xs font-medium text-on-surface shadow-2xl backdrop-blur-xl">
            <div class="flex items-center gap-2">
              <span class="h-2 w-2 shrink-0 rounded-full bg-danger-fg" aria-hidden="true"></span>
              <span>{{ toast.message }}</span>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <button
                type="button"
                class="rounded bg-primary/15 px-2.5 py-1 font-semibold text-primary hover:bg-primary/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                (click)="undoDelete()"
              >
                Deshacer
              </button>
              <button
                type="button"
                class="text-accent underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
                (click)="dismissToast()"
              >
                Cerrar
              </button>
            </div>
          </div>
        }
      </div>

      <!-- Resource Table Container: Glass card with alpha >= 0.92 and section header -->
      <section class="w-full max-w-full rounded-2xl border border-border bg-surface-muted/[0.92] p-5 sm:p-6 shadow-2xl backdrop-blur-xl space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-3">
          <div>
            <span class="font-mono text-xs font-semibold tracking-wider text-accent uppercase">
              RESULTADOS DE EXPLORACIÓN
            </span>
            <h2
              #resultsHeading
              tabindex="-1"
              class="text-base sm:text-lg font-bold text-on-surface font-sans"
            >
              {{ currentResourceTitle() }}
              @if (!store.loading() && !store.error()) {
                <span class="text-sm font-semibold text-primary">{{ store.totalCount() }}</span><span class="sr-only"> resultados</span>
              }
            </h2>
          </div>
          <div class="flex items-center gap-3">
            @if (store.resource() === 'character') {
              <div
                role="group"
                aria-label="Modo de visualización"
                class="inline-flex rounded-lg border border-border-strong bg-surface p-0.5 shadow-sm"
              >
                <button
                  type="button"
                  [attr.aria-pressed]="characterViewMode() === 'table'"
                  (click)="characterViewMode.set('table')"
                  class="rounded-md px-3 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  [class]="
                    characterViewMode() === 'table'
                      ? 'bg-primary text-on-primary shadow'
                      : 'text-on-surface-muted hover:text-on-surface'
                  "
                >
                  Tabla
                </button>
                <button
                  type="button"
                  [attr.aria-pressed]="characterViewMode() === 'grid'"
                  (click)="characterViewMode.set('grid')"
                  class="rounded-md px-3 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  [class]="
                    characterViewMode() === 'grid'
                      ? 'bg-primary text-on-primary shadow'
                      : 'text-on-surface-muted hover:text-on-surface'
                  "
                >
                  Cuadrícula
                </button>
              </div>
            }
            <div class="font-mono text-xs text-on-surface-muted">
              {{ store.loading() ? 'Sincronizando...' : (store.error() ? 'Error' : 'Listo') }}
            </div>
          </div>
        </div>

        @switch (store.resource()) {
          @case ('character') {
            @if (characterViewMode() === 'table') {
              <!-- Custom Cell Templates for Character Resource (Extra 6) -->
              <ng-template #nameCell let-char>
                <div class="flex items-center gap-3">
                  <img
                    [src]="char.image"
                    width="32"
                    height="32"
                    loading="lazy"
                    alt=""
                    [class]="ringClassesFor(char.status)"
                    class="h-8 w-8 shrink-0 rounded-full object-cover border border-border"
                  />
                  <span class="font-medium text-on-surface">{{ char.name }}</span>
                </div>
              </ng-template>

              <ng-template #statusCell let-char>
                <app-status-badge [status]="char.status" />
              </ng-template>

              <ui-table
                [columns]="characterColumns()"
                [rows]="displayCharacters()"
                [loading]="store.loading()"
                [errorMessage]="store.error()"
                [emptyMessage]="emptyMessage()"
                (actionTriggered)="onCharacterAction($event)"
              />
            } @else {
              <!-- Character Grid View (Extra 7) -->
              <div class="w-full" [attr.aria-busy]="store.loading()">
                @if (store.loading()) {
                  <!-- Skeleton Grid -->
                  <div
                    class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
                    aria-label="Cargando personajes"
                  >
                    <span class="sr-only">Cargando</span>
                    @for (dummy of [1, 2, 3, 4, 5, 6, 7, 8]; track $index) {
                      <div class="motion-reduce:animate-none animate-pulse rounded-lg border border-border-strong bg-surface p-4 space-y-3">
                        <div class="h-4 w-3/4 rounded bg-surface-muted"></div>
                        <div class="h-3 w-1/2 rounded bg-surface-muted"></div>
                        <div class="h-40 w-full rounded bg-surface-muted"></div>
                        <div class="h-4 w-20 rounded bg-surface-muted"></div>
                        <div class="flex gap-2 pt-2">
                          <div class="h-7 w-16 rounded bg-surface-muted"></div>
                          <div class="h-7 w-16 rounded bg-surface-muted"></div>
                        </div>
                      </div>
                    }
                  </div>
                } @else if (store.error()) {
                  <!-- Error State -->
                  <div
                    role="alert"
                    class="rounded-lg border border-border bg-surface px-6 py-12 text-center"
                  >
                    <div class="flex flex-col items-center justify-center gap-2">
                      <svg
                        class="h-8 w-8 text-danger-fg"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke-width="1.5"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
                        />
                      </svg>
                      <p class="text-sm font-medium text-danger-fg">
                        {{ store.error() }}
                      </p>
                    </div>
                  </div>
                } @else if (displayCharacters().length === 0) {
                  <!-- Empty State -->
                  <div class="rounded-lg border border-border bg-surface px-6 py-12 text-center">
                    <div class="flex flex-col items-center justify-center gap-2">
                      <svg
                        class="h-8 w-8 text-on-surface-muted"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke-width="1.5"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M20.25 7.5l-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0-3-3m3 3 3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z"
                        />
                      </svg>
                      <p class="text-sm font-medium text-on-surface-muted">
                        {{ emptyMessage() }}
                      </p>
                    </div>
                  </div>
                } @else {
                  <!-- Cards Grid -->
                  <ul
                    role="list"
                    class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 list-none p-0 m-0"
                  >
                    @for (char of displayCharacters(); track char.id) {
                      <li class="h-full">
                        <ui-card
                          [title]="char.name"
                          [subtitle]="char.species"
                          elevation="outlined"
                          class="h-full"
                          (headerClicked)="onCharacterAction({ action: 'view', row: char })"
                        >
                          <div class="flex flex-col gap-3">
                            <img
                              [src]="char.image"
                              width="300"
                              height="300"
                              loading="lazy"
                              alt=""
                              [class]="ringClassesFor(char.status)"
                              class="w-full aspect-square object-cover rounded-md border border-border"
                            />
                            <div class="flex items-center justify-between">
                              <app-status-badge [status]="char.status" />
                              <span class="text-xs text-on-surface-muted font-mono">
                                #{{ char.id }}
                              </span>
                            </div>
                            <div class="flex items-center justify-end gap-2 pt-2 border-t border-border">
                              <ui-button
                                label="Ver"
                                variant="secondary"
                                size="sm"
                                (clicked)="onCharacterAction({ action: 'view', row: char })"
                              />
                              <ui-button
                                label="Eliminar"
                                variant="danger"
                                size="sm"
                                (clicked)="onCharacterAction({ action: 'delete', row: char })"
                              />
                            </div>
                          </div>
                        </ui-card>
                      </li>
                    }
                  </ul>
                }
              </div>
            }
          }
          @case ('episode') {
            <ui-table
              [columns]="episodeColumns"
              [rows]="store.episodes()"
              [loading]="store.loading()"
              [errorMessage]="store.error()"
              [emptyMessage]="emptyMessage()"
              (actionTriggered)="onEpisodeAction($event)"
            />
          }
          @case ('location') {
            <ui-table
              [columns]="locationColumns"
              [rows]="store.locations()"
              [loading]="store.loading()"
              [errorMessage]="store.error()"
              [emptyMessage]="emptyMessage()"
              (actionTriggered)="onLocationAction($event)"
            />
          }
        }

        @if (store.error()) {
          <div class="mt-4 flex justify-end">
            <ui-button
              label="Reintentar"
              variant="secondary"
              size="sm"
              (clicked)="onRetry()"
            />
          </div>
        }

        <!-- Locally Hidden Records Notification (Extra 5) -->
        @if (store.hiddenCount() > 0) {
          <div
            role="note"
            class="flex items-center gap-2 rounded-lg border border-border bg-surface/80 px-3.5 py-2 text-xs text-on-surface-muted"
          >
            <span class="h-2 w-2 rounded-full bg-accent" aria-hidden="true"></span>
            <span>
              {{ store.hiddenCount() }} {{ store.hiddenCount() === 1 ? 'registro oculto localmente' : 'registros ocultos localmente' }}
            </span>
          </div>
        }

        <!-- Accessible Pagination Navigation (Extra 5) -->
        @if (store.totalPages() > 0) {
          <nav
            aria-label="Paginación"
            class="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-4"
          >
            <div #prevBtnWrapper>
              <ui-button
                label="Anterior"
                variant="secondary"
                size="sm"
                [disabled]="store.page() <= 1 || store.loading()"
                (clicked)="onPrevPage()"
              />
            </div>

            <span aria-live="polite" class="text-sm font-medium text-on-surface font-sans">
              Página {{ store.page() }} de {{ store.totalPages() }}
            </span>

            <div #nextBtnWrapper>
              <ui-button
                label="Siguiente"
                variant="secondary"
                size="sm"
                [disabled]="store.page() >= store.totalPages() || store.loading()"
                (clicked)="onNextPage()"
              />
            </div>
          </nav>
        }
      </section>

      <!-- Event Log Panel (actionTriggered audit stream) -->
      <section
        aria-labelledby="event-log-heading"
        class="w-full max-w-full rounded-2xl border border-border bg-surface-muted/[0.92] p-5 sm:p-6 shadow-2xl backdrop-blur-xl space-y-4"
      >
        <div class="flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <span class="font-mono text-xs font-semibold tracking-wider text-accent uppercase">
              REGISTRO DE INTERACCIONES
            </span>
            <h2 id="event-log-heading" class="text-base font-bold text-on-surface font-sans">
              Eventos de acciones (actionTriggered)
            </h2>
          </div>
          @if (eventLog().length > 0) {
            <button
              type="button"
              class="text-xs font-semibold text-accent underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
              (click)="clearEventLog()"
            >
              Limpiar registro
            </button>
          }
        </div>

        @if (eventLog().length === 0) {
          <p class="text-xs text-on-surface-muted">
            Aún no se han registrado acciones sobre la tabla.
          </p>
        } @else {
          <ul class="space-y-2 max-h-60 overflow-y-auto" aria-label="Registro de eventos de acciones">
            @for (entry of eventLog(); track entry.id) {
              <li class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                <div class="flex items-center gap-2 min-w-0">
                  <span
                    class="rounded px-2 py-0.5 font-semibold"
                    [class]="entry.action === 'view' ? 'text-primary bg-primary/10' : 'text-danger-fg bg-danger/10'"
                  >
                    {{ entry.action === 'view' ? 'Ver' : 'Eliminar' }}
                  </span>
                  <span class="font-mono text-on-surface-muted">{{ resourceSingularLabels[entry.resource] }}</span>
                  <span class="font-medium text-on-surface truncate">
                    {{ entry.recordName }} (ID: {{ entry.recordId }})
                  </span>
                </div>
                <span class="font-mono text-on-surface-muted shrink-0">{{ entry.timestamp }}</span>
              </li>
            }
          </ul>
        }
      </section>

      <!-- Detail Modal -->
      <app-modal
        [open]="activeDetail() !== null"
        label="Detalle del Recurso"
        (closed)="closeDetailModal()"
      >
        @if (activeDetail(); as detail) {
          <ui-card [title]="detail.record.name" elevation="flat">
            <div class="mt-4 space-y-4 text-sm text-on-surface">
              @switch (detail.resource) {
                @case ('character') {
                  <div class="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                    <img
                      data-field="character-image"
                      [src]="detail.record.image"
                      [alt]="detail.record.name"
                      [class]="ringClassesFor(detail.record.status)"
                      class="h-32 w-32 rounded-lg border border-border-strong object-cover shadow-sm"
                    />
                    <dl class="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-xs">
                      <dt class="font-bold text-on-surface">ID:</dt>
                      <dd data-field="character-id" class="text-on-surface-muted">{{ detail.record.id }}</dd>

                      <dt class="font-bold text-on-surface">Nombre:</dt>
                      <dd data-field="character-name" class="text-on-surface-muted">{{ detail.record.name }}</dd>

                      <dt class="font-bold text-on-surface">Estado:</dt>
                      <dd data-field="character-status" class="text-on-surface-muted">{{ translateStatus(detail.record.status) }}</dd>

                      <dt class="font-bold text-on-surface">Especie:</dt>
                      <dd data-field="character-species" class="text-on-surface-muted">{{ detail.record.species || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Tipo:</dt>
                      <dd data-field="character-type" class="text-on-surface-muted">{{ detail.record.type || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Género:</dt>
                      <dd data-field="character-gender" class="text-on-surface-muted">{{ translateGender(detail.record.gender) }}</dd>

                      <dt class="font-bold text-on-surface">Origen:</dt>
                      <dd data-field="character-origin" class="min-w-0 text-on-surface-muted">
                        @if (detail.record.origin.url !== '') {
                          <a
                            data-field-role="link"
                            [href]="detail.record.origin.url"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="[overflow-wrap:anywhere] text-xs font-semibold text-primary underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
                          >{{ detail.record.origin.name || '—' }}</a>
                        } @else {
                          {{ detail.record.origin.name || '—' }}
                        }
                      </dd>

                      <dt class="font-bold text-on-surface">Ubicación:</dt>
                      <dd data-field="character-location" class="min-w-0 text-on-surface-muted">
                        @if (detail.record.location.url !== '') {
                          <a
                            data-field-role="link"
                            [href]="detail.record.location.url"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="[overflow-wrap:anywhere] text-xs font-semibold text-primary underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
                          >{{ detail.record.location.name || '—' }}</a>
                        } @else {
                          {{ detail.record.location.name || '—' }}
                        }
                      </dd>

                      <dt class="font-bold text-on-surface">Episodios:</dt>
                      <dd data-field="character-episodes" class="text-on-surface-muted">
                        {{ detail.record.episode.length }} apariciones
                        <details class="text-xs">
                          <summary class="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">Ver IDs</summary>
                          <span data-field="character-episode-ids" class="font-mono">{{ detailIds(detail.record.episode).join(', ') }}</span>
                        </details>
                      </dd>

                      <dt class="font-bold text-on-surface">URL:</dt>
                      <dd data-field="character-url" class="min-w-0 text-on-surface-muted">
                        @if (detail.record.url !== '') {
                          <a
                            data-field-role="link"
                            [href]="detail.record.url"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="[overflow-wrap:anywhere] text-xs font-semibold text-primary underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
                          >{{ detail.record.url }}</a>
                        } @else {
                          —
                        }
                      </dd>

                      <dt class="font-bold text-on-surface">Fecha creación:</dt>
                      <dd data-field="character-created" class="text-on-surface-muted">{{ formatDate(detail.record.created) }}</dd>
                    </dl>
                  </div>
                }
                @case ('episode') {
                  <dl class="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <dt class="font-bold text-on-surface">ID:</dt>
                    <dd data-field="episode-id" class="text-on-surface-muted">{{ detail.record.id }}</dd>

                    <dt class="font-bold text-on-surface">Nombre:</dt>
                    <dd data-field="episode-name" class="text-on-surface-muted">{{ detail.record.name }}</dd>

                    <dt class="font-bold text-on-surface">Código Episodio:</dt>
                    <dd data-field="episode-code" class="text-on-surface-muted">{{ detail.record.episode }}</dd>

                    <dt class="font-bold text-on-surface">Fecha de emisión:</dt>
                    <dd data-field="episode-air-date" class="text-on-surface-muted">{{ detail.record.air_date || '—' }}</dd>

                    <dt class="font-bold text-on-surface">Personajes:</dt>
                    <dd data-field="episode-characters" class="text-on-surface-muted">
                      {{ detail.record.characters.length }} personajes
                      <details class="text-xs">
                        <summary class="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">Ver IDs</summary>
                        <span data-field="episode-character-ids" class="font-mono">{{ detailIds(detail.record.characters).join(', ') }}</span>
                      </details>
                    </dd>

                    <dt class="font-bold text-on-surface">URL:</dt>
                    <dd data-field="episode-url" class="min-w-0 text-on-surface-muted">
                      @if (detail.record.url !== '') {
                        <a
                          data-field-role="link"
                          [href]="detail.record.url"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="[overflow-wrap:anywhere] text-xs font-semibold text-primary underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
                        >{{ detail.record.url }}</a>
                      } @else {
                        —
                      }
                    </dd>

                    <dt class="font-bold text-on-surface">Fecha creación:</dt>
                    <dd data-field="episode-created" class="text-on-surface-muted">{{ formatDate(detail.record.created) }}</dd>
                  </dl>
                }
                @case ('location') {
                  <dl class="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <dt class="font-bold text-on-surface">ID:</dt>
                    <dd data-field="location-id" class="text-on-surface-muted">{{ detail.record.id }}</dd>

                    <dt class="font-bold text-on-surface">Nombre:</dt>
                    <dd data-field="location-name" class="text-on-surface-muted">{{ detail.record.name }}</dd>

                    <dt class="font-bold text-on-surface">Tipo:</dt>
                    <dd data-field="location-type" class="text-on-surface-muted">{{ detail.record.type || '—' }}</dd>

                    <dt class="font-bold text-on-surface">Dimensión:</dt>
                    <dd data-field="location-dimension" class="text-on-surface-muted">{{ detail.record.dimension || '—' }}</dd>

                    <dt class="font-bold text-on-surface">Residentes:</dt>
                    <dd data-field="location-residents" class="text-on-surface-muted">
                      {{ detail.record.residents.length }} residentes
                      <details class="text-xs">
                        <summary class="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">Ver IDs</summary>
                        <span data-field="location-resident-ids" class="font-mono">{{ detailIds(detail.record.residents).join(', ') }}</span>
                      </details>
                    </dd>

                    <dt class="font-bold text-on-surface">URL:</dt>
                    <dd data-field="location-url" class="min-w-0 text-on-surface-muted">
                      @if (detail.record.url !== '') {
                        <a
                          data-field-role="link"
                          [href]="detail.record.url"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="[overflow-wrap:anywhere] text-xs font-semibold text-primary underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1"
                        >{{ detail.record.url }}</a>
                      } @else {
                        —
                      }
                    </dd>

                    <dt class="font-bold text-on-surface">Fecha creación:</dt>
                    <dd data-field="location-created" class="text-on-surface-muted">{{ formatDate(detail.record.created) }}</dd>
                  </dl>
                }
              }

              <div class="mt-6 flex justify-end pt-4 border-t border-border">
                <ui-button
                  label="Cerrar"
                  variant="secondary"
                  size="sm"
                  (clicked)="closeDetailModal()"
                />
              </div>
            </div>
          </ui-card>
        }
      </app-modal>

      <!-- Delete Confirmation Modal -->
      <app-modal
        [open]="recordToDelete() !== null"
        label="Confirmar Eliminación"
        (closed)="cancelDelete()"
      >
        @if (recordToDelete(); as toDelete) {
          <div class="space-y-4">
            <h3 class="text-base font-bold text-danger-fg font-sans">
              Confirmar Eliminación
            </h3>
            <p class="text-sm text-on-surface">
              ¿Está seguro de que desea eliminar
              <span class="font-semibold text-primary">"{{ toDelete.record.name }}"</span>
              (ID: {{ toDelete.record.id }})?
            </p>
            <p class="text-xs text-on-surface-muted">
              Esta acción solo afectará el estado visual local en memoria y no modificará el servidor de Rick and Morty.
            </p>

            <div class="mt-6 flex justify-end gap-3 pt-4 border-t border-border">
              <ui-button
                label="Cancelar"
                variant="secondary"
                size="sm"
                (clicked)="cancelDelete()"
              />
              <ui-button
                label="Eliminar"
                variant="danger"
                size="sm"
                (clicked)="confirmDelete()"
              />
            </div>
          </div>
        }
      </app-modal>
    </div>
  `,
})
export class AppExplorer {
  /** Feature store that supplies the explorer state and actions. */
  readonly store = inject(ExplorerStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  // Configuration options
  protected readonly statusFilterDotClasses = statusFilterDotClasses;
  protected readonly resourceOptions = RESOURCE_OPTIONS;
  protected readonly resourceSingularLabels = RESOURCE_SINGULAR_LABELS;
  protected readonly statusFilterOptions = STATUS_FILTER_OPTIONS;
  protected readonly episodeColumns = EPISODE_COLUMNS;
  protected readonly locationColumns = LOCATION_COLUMNS;

  // Custom cell templates (Extra 6)
  /** Optional template used to render character names in the table. */
  readonly nameCell = viewChild<TemplateRef<{ readonly $implicit: Character }>>('nameCell');

  /** Optional template used to render character statuses in the table. */
  readonly statusCell = viewChild<TemplateRef<{ readonly $implicit: Character }>>('statusCell');

  /**
   * Character columns dynamically augmented with custom cell templates when available.
   * Tolerates undefined gracefully during initial template initialization.
   */
  readonly characterColumns = computed<readonly TableColumn<Character>[]>(() => {
    const nameTpl = this.nameCell();
    const statusTpl = this.statusCell();
    return CHARACTER_COLUMNS.map((col) => {
      if (col.key === 'name' && nameTpl) {
        return { ...col, cell: nameTpl };
      }
      if (col.key === 'status' && statusTpl) {
        return { ...col, cell: statusTpl };
      }
      return col;
    });
  });

  // Active interaction modals
  /** Current character presentation mode: table or grid. */
  readonly characterViewMode = signal<'table' | 'grid'>(this.initialCharacterViewMode());

  /** Record currently shown in the detail modal, or null. */
  readonly activeDetail = signal<ActiveDetail | null>(null);

  /** Record currently shown in the delete confirmation modal, or null. */
  readonly recordToDelete = signal<ActiveDetail | null>(null);

  /** Visible deletion toast state, or null. */
  readonly activeToast = signal<DeleteToastState | null>(null);

  /** Most recent user actions recorded for the explorer. */
  readonly eventLog = signal<readonly ExplorerEventLogEntry[]>([]);

  /** Element reference for the previous-page control wrapper. */
  readonly prevBtnWrapper = viewChild<ElementRef<HTMLElement>>('prevBtnWrapper');

  /** Element reference for the next-page control wrapper. */
  readonly nextBtnWrapper = viewChild<ElementRef<HTMLElement>>('nextBtnWrapper');

  /** Element reference for the results heading focus target. */
  readonly resultsHeading = viewChild<ElementRef<HTMLElement>>('resultsHeading');
  private nextLogId = 1;
  private toastTimerId: ReturnType<typeof setTimeout> | null = null;
  private toastDeadline = 0;
  private toastRemainingMs = TOAST_DURATION_MS;
  private isToastHovered = false;
  private isToastFocused = false;

  /**
   * Character list with localized gender labels for table presentation.
   */
  protected readonly displayCharacters = computed<readonly Character[]>(() => {
    return this.store.characters().map((char) => ({
      ...char,
      gender: this.translateGender(char.gender),
    }));
  });

  protected translateStatus(status: CharacterStatus | string): string {
    if (status in STATUS_LABELS) {
      return STATUS_LABELS[status as keyof typeof STATUS_LABELS];
    }
    return status;
  }

  protected ringClassesFor(status: CharacterStatus | string): string {
    return statusRingClasses(status);
  }

  protected detailIds(urls: readonly string[]): readonly string[] {
    return urls
      .map((url) => idFromUrl(url))
      .filter((id): id is string => id !== null);
  }

  protected translateGender(gender: string): string {
    return GENDER_LABELS[gender] ?? (gender || '—');
  }

  constructor() {
    this.destroyRef.onDestroy(() => this.clearToastTimer());
  }

  /**
   * Evaluates viewport width at initialization.
   * If < 640px, characters start in 'grid' view; otherwise 'table'.
   * Safely protects against environments without window or matchMedia (e.g. SSR, test runners).
   */
  private initialCharacterViewMode(): 'table' | 'grid' {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 639.98px)').matches
    ) {
      return 'grid';
    }
    return 'table';
  }

  /**
   * Title for the active resource section.
   */
  protected readonly currentResourceTitle = computed<string>(() => {
    switch (this.store.resource()) {
      case 'character':
        return 'Personajes';
      case 'episode':
        return 'Episodios';
      case 'location':
        return 'Ubicaciones';
      default:
        return 'Explorador';
    }
  });

  /**
   * Placeholder for the search input, contextual to the active resource.
   */
  protected readonly searchPlaceholder = computed<string>(() => {
    switch (this.store.resource()) {
      case 'character':
        return 'Buscar personajes…';
      case 'episode':
        return 'Buscar episodios…';
      case 'location':
        return 'Buscar ubicaciones…';
      default:
        return 'Buscar personajes…';
    }
  });

  /**
   * Computes a contextual empty message based on active status filter and search query.
   */
  readonly emptyMessage = computed<string>(() => {
    const rawItemsCount = this.store.data().items.length;
    const visibleCount =
      this.store.resource() === 'character'
        ? this.store.characters().length
        : this.store.resource() === 'episode'
          ? this.store.episodes().length
          : this.store.locations().length;

    if (rawItemsCount > 0 && visibleCount === 0) {
      return 'Todos los registros de esta página están ocultos localmente.';
    }

    const search = this.store.searchQuery().trim();
    if (search !== '') {
      return `Sin resultados para «${search}».`;
    }
    const filter = this.store.statusFilter();
    if (this.store.resource() === 'character' && filter !== null) {
      return `No hay personajes con estado "${filter}".`;
    }
    return 'No hay resultados.';
  });

  /**
   * Sends the current search field value to the store.
   *
   * @param event Input event raised by the native search field.
   */
  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (target) {
      this.store.setSearch(target.value);
    }
  }

  /** Retries the failed request and restores focus to the results heading. */
  onRetry(): void {
    this.store.retry();
    afterNextRender(
      () => {
        this.resultsHeading()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  /** Moves to the previous page and handles focus at the first-page boundary. */
  onPrevPage(): void {
    const willBeFirst = this.store.page() - 1 <= 1;
    this.store.prevPage();
    if (willBeFirst) {
      afterNextRender(
        () => {
          const nextBtn = this.nextBtnWrapper()?.nativeElement.querySelector('button');
          nextBtn?.focus();
        },
        { injector: this.injector },
      );
    }
  }

  /** Moves to the next page and handles focus at the last-page boundary. */
  onNextPage(): void {
    const willBeLast = this.store.page() + 1 >= this.store.totalPages();
    this.store.nextPage();
    if (willBeLast) {
      afterNextRender(
        () => {
          const prevBtn = this.prevBtnWrapper()?.nativeElement.querySelector('button');
          prevBtn?.focus();
        },
        { injector: this.injector },
      );
    }
  }

  protected onResourceChange(option: SelectOption): void {
    if (!isResourceType(option.value) || option.value === this.store.resource()) {
      return;
    }
    this.dismissToast();
    this.characterViewMode.set(this.initialCharacterViewMode());
    this.store.selectResource(option.value);
  }

  protected onStatusChange(option: SelectOption): void {
    if (option.value === 'all') {
      this.store.selectStatus(null);
    } else if (isStatusFilter(option.value)) {
      this.store.selectStatus(option.value);
    }
  }

  protected onCharacterAction(event: TableAction<Character>): void {
    this.recordEvent('character', event.action, event.row.id, event.row.name);
    if (event.action === 'view') {
      this.activeDetail.set({ resource: 'character', record: event.row });
    } else {
      this.recordToDelete.set({ resource: 'character', record: event.row });
    }
  }

  protected onEpisodeAction(event: TableAction<Episode>): void {
    this.recordEvent('episode', event.action, event.row.id, event.row.name);
    if (event.action === 'view') {
      this.activeDetail.set({ resource: 'episode', record: event.row });
    } else {
      this.recordToDelete.set({ resource: 'episode', record: event.row });
    }
  }

  protected onLocationAction(event: TableAction<Location>): void {
    this.recordEvent('location', event.action, event.row.id, event.row.name);
    if (event.action === 'view') {
      this.activeDetail.set({ resource: 'location', record: event.row });
    } else {
      this.recordToDelete.set({ resource: 'location', record: event.row });
    }
  }

  protected clearEventLog(): void {
    this.eventLog.set([]);
  }

  private recordEvent(
    resource: ResourceType,
    action: 'view' | 'delete',
    recordId: number,
    recordName: string,
  ): void {
    const timestamp = new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());

    const entry: ExplorerEventLogEntry = {
      id: this.nextLogId++,
      timestamp,
      resource,
      action,
      recordId,
      recordName,
    };

    this.eventLog.update((entries) => [entry, ...entries].slice(0, 20));
  }

  protected closeDetailModal(): void {
    this.activeDetail.set(null);
  }

  protected cancelDelete(): void {
    this.recordToDelete.set(null);
  }

  protected confirmDelete(): void {
    const target = this.recordToDelete();
    if (target) {
      this.store.removeLocally(target.record.id);
      this.recordToDelete.set(null);
      this.showDeleteToast(target.resource, target.record.id, target.record.name);
    }
  }

  protected undoDelete(): void {
    const toast = this.activeToast();
    if (toast) {
      this.store.restoreLocally(toast.resource, toast.recordId);
      this.dismissToast();
    }
  }

  protected dismissToast(): void {
    this.clearToastTimer();
    this.activeToast.set(null);
  }

  protected onToastMouseEnter(): void {
    this.isToastHovered = true;
    this.pauseToastTimer();
  }

  protected onToastMouseLeave(): void {
    this.isToastHovered = false;
    this.startToastTimer();
  }

  protected onToastFocusIn(): void {
    this.isToastFocused = true;
    this.pauseToastTimer();
  }

  protected onToastFocusOut(event: FocusEvent): void {
    const container = event.currentTarget;
    const related = event.relatedTarget;
    if (
      container instanceof HTMLElement &&
      related instanceof Node &&
      container.contains(related)
    ) {
      return;
    }
    this.isToastFocused = false;
    this.startToastTimer();
  }

  private showDeleteToast(
    resource: ResourceType,
    recordId: number,
    recordName: string,
  ): void {
    this.clearToastTimer();
    this.toastRemainingMs = TOAST_DURATION_MS;
    this.isToastHovered = false;
    this.isToastFocused = false;
    this.activeToast.set({
      resource,
      recordId,
      recordName,
      message: `Registro eliminado localmente: ${RESOURCE_SINGULAR_LABELS[resource]} ${recordName} (ID: ${recordId})`,
    });
    this.startToastTimer();
  }

  private startToastTimer(): void {
    if (this.isToastHovered || this.isToastFocused || this.activeToast() === null) {
      return;
    }
    this.clearToastTimer();
    this.toastDeadline = Date.now() + this.toastRemainingMs;
    this.toastTimerId = setTimeout(() => {
      this.toastTimerId = null;
      this.activeToast.set(null);
    }, this.toastRemainingMs);
  }

  private pauseToastTimer(): void {
    if (this.toastTimerId !== null) {
      clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
      this.toastRemainingMs = Math.max(0, this.toastDeadline - Date.now());
    }
  }

  private clearToastTimer(): void {
    if (this.toastTimerId !== null) {
      clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
  }

  /**
   * Formats an ISO date string into a localized Spanish date in UTC.
   */
  protected formatDate(iso: string): string {
    if (!iso) {
      return '—';
    }
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
      return iso;
    }
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(parsed);
  }
}
