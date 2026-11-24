import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  SelectOption,
  TableAction,
  UiButton,
  UiCard,
  UiSelect,
  UiTable,
} from '@instaleap/ui-lib';
import { Character } from '../../core/models/character.model';
import { Episode } from '../../core/models/episode.model';
import { Location } from '../../core/models/location.model';
import { AppModal } from '../../shared/modal/modal';
import { ExplorerStore } from './explorer.store';
import {
  CHARACTER_COLUMNS,
  EPISODE_COLUMNS,
  isResourceType,
  isStatusFilter,
  LOCATION_COLUMNS,
  RESOURCE_OPTIONS,
  STATUS_FILTER_OPTIONS,
} from './resource-config';

/**
 * Strongly typed discriminated union representing the currently active entity detail.
 */
export type ActiveDetail =
  | { readonly resource: 'character'; readonly record: Character }
  | { readonly resource: 'episode'; readonly record: Episode }
  | { readonly resource: 'location'; readonly record: Location };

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
  imports: [UiSelect, UiTable, UiCard, UiButton, AppModal],
  template: `
    <div class="space-y-6">
      <!-- Controls bar: Sticky glass panel with alpha >= 0.92, backdrop blur and strong border -->
      <section class="sticky top-4 z-20 rounded-2xl border border-border bg-surface-muted/[0.92] p-5 sm:p-6 shadow-2xl backdrop-blur-xl">
        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <!-- Resource selection -->
          <div>
            <ui-select
              label="Recurso"
              placeholder="Seleccione recurso"
              [options]="resourceOptions"
              [value]="store.resource()"
              (selectionChange)="onResourceChange($event)"
            />
          </div>

          <!-- Status filter -->
          <div>
            <ui-select
              label="Filtro de Estado"
              placeholder="Todos los estados"
              [options]="statusFilterOptions"
              [value]="store.statusFilter()"
              [disabled]="!store.statusFilterEnabled()"
              (selectionChange)="onStatusChange($event)"
            />

            @if (!store.statusFilterEnabled()) {
              <p class="mt-2 text-xs font-medium text-on-surface-muted">
                El filtro de estado solo está disponible para Characters.
              </p>
            }
          </div>
        </div>
      </section>

      <!-- Deletion audit log banner -->
      @if (lastDeletedSummary(); as summary) {
        <div class="flex items-center justify-between rounded-xl border border-border-strong bg-surface-muted/[0.92] p-4 text-xs font-medium text-on-surface shadow-lg backdrop-blur-md">
          <div class="flex items-center gap-2">
            <span class="h-2 w-2 rounded-full bg-danger-fg"></span>
            <span>{{ summary }}</span>
          </div>
          <button
            type="button"
            class="text-accent underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            (click)="lastDeletedSummary.set(null)"
          >
            Cerrar aviso
          </button>
        </div>
      }

      <!-- Resource Table Container: Glass card with alpha >= 0.92 and section header -->
      <section class="w-full max-w-full rounded-2xl border border-border bg-surface-muted/[0.92] p-5 sm:p-6 shadow-2xl backdrop-blur-xl space-y-4">
        <div class="flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <span class="font-mono text-xs font-semibold tracking-wider text-accent uppercase">
              RESULTADOS DE EXPLORACIÓN
            </span>
            <h2 class="text-base sm:text-lg font-bold text-on-surface font-sans">
              {{ currentResourceTitle() }}
            </h2>
          </div>
          <div class="font-mono text-xs text-on-surface-muted">
            {{ store.loading() ? 'Sincronizando...' : (store.error() ? 'Error' : 'Listo') }}
          </div>
        </div>

        @switch (store.resource()) {
          @case ('character') {
            <ui-table
              [columns]="characterColumns"
              [rows]="store.characters()"
              [loading]="store.loading()"
              [errorMessage]="store.error()"
              [emptyMessage]="emptyMessage()"
              (actionTriggered)="onCharacterAction($event)"
            />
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
                      [src]="detail.record.image"
                      [alt]="detail.record.name"
                      class="h-32 w-32 rounded-lg border border-border-strong object-cover shadow-sm"
                    />
                    <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                      <dt class="font-bold text-on-surface">ID:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.id }}</dd>

                      <dt class="font-bold text-on-surface">Estado:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.status }}</dd>

                      <dt class="font-bold text-on-surface">Especie:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.species || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Género:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.gender || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Tipo:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.type || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Origen:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.origin.name || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Ubicación:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.location.name || '—' }}</dd>

                      <dt class="font-bold text-on-surface">Episodios:</dt>
                      <dd class="text-on-surface-muted">{{ detail.record.episode.length }} apariciones</dd>

                      <dt class="font-bold text-on-surface">Fecha creación:</dt>
                      <dd class="text-on-surface-muted">{{ formatDate(detail.record.created) }}</dd>
                    </dl>
                  </div>
                }
                @case ('episode') {
                  <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <dt class="font-bold text-on-surface">ID:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.id }}</dd>

                    <dt class="font-bold text-on-surface">Código Episodio:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.episode }}</dd>

                    <dt class="font-bold text-on-surface">Fecha de Emisión:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.air_date }}</dd>

                    <dt class="font-bold text-on-surface">Personajes:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.characters.length }} personajes</dd>

                    <dt class="font-bold text-on-surface">Fecha creación:</dt>
                    <dd class="text-on-surface-muted">{{ formatDate(detail.record.created) }}</dd>
                  </dl>
                }
                @case ('location') {
                  <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <dt class="font-bold text-on-surface">ID:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.id }}</dd>

                    <dt class="font-bold text-on-surface">Tipo:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.type || '—' }}</dd>

                    <dt class="font-bold text-on-surface">Dimensión:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.dimension || '—' }}</dd>

                    <dt class="font-bold text-on-surface">Residentes:</dt>
                    <dd class="text-on-surface-muted">{{ detail.record.residents.length }} residentes</dd>

                    <dt class="font-bold text-on-surface">Fecha creación:</dt>
                    <dd class="text-on-surface-muted">{{ formatDate(detail.record.created) }}</dd>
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
  readonly store = inject(ExplorerStore);

  // Configuration options
  protected readonly resourceOptions = RESOURCE_OPTIONS;
  protected readonly statusFilterOptions = STATUS_FILTER_OPTIONS;
  protected readonly characterColumns = CHARACTER_COLUMNS;
  protected readonly episodeColumns = EPISODE_COLUMNS;
  protected readonly locationColumns = LOCATION_COLUMNS;

  // Active interaction modals
  readonly activeDetail = signal<ActiveDetail | null>(null);
  readonly recordToDelete = signal<ActiveDetail | null>(null);
  readonly lastDeletedSummary = signal<string | null>(null);

  /**
   * Title for the active resource section.
   */
  protected readonly currentResourceTitle = computed<string>(() => {
    switch (this.store.resource()) {
      case 'character':
        return 'Personajes Multiversales';
      case 'episode':
        return 'Episodios y Transmisiones';
      case 'location':
        return 'Ubicaciones y Dimensiones';
      default:
        return 'Explorador';
    }
  });

  /**
   * Computes a contextual empty message based on active status filter.
   */
  protected readonly emptyMessage = computed<string>(() => {
    const filter = this.store.statusFilter();
    if (this.store.resource() === 'character' && filter !== null) {
      return `No hay personajes con estado "${filter}".`;
    }
    return 'No hay resultados.';
  });

  protected onResourceChange(option: SelectOption): void {
    if (isResourceType(option.value)) {
      this.store.selectResource(option.value);
    }
  }

  protected onStatusChange(option: SelectOption): void {
    if (isStatusFilter(option.value)) {
      this.store.selectStatus(option.value);
    }
  }

  protected onCharacterAction(event: TableAction<Character>): void {
    if (event.action === 'view') {
      this.activeDetail.set({ resource: 'character', record: event.row });
    } else {
      this.recordToDelete.set({ resource: 'character', record: event.row });
    }
  }

  protected onEpisodeAction(event: TableAction<Episode>): void {
    if (event.action === 'view') {
      this.activeDetail.set({ resource: 'episode', record: event.row });
    } else {
      this.recordToDelete.set({ resource: 'episode', record: event.row });
    }
  }

  protected onLocationAction(event: TableAction<Location>): void {
    if (event.action === 'view') {
      this.activeDetail.set({ resource: 'location', record: event.row });
    } else {
      this.recordToDelete.set({ resource: 'location', record: event.row });
    }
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
      this.lastDeletedSummary.set(
        `Registro eliminado localmente: [${target.resource}] ${target.record.name} (ID: ${target.record.id})`,
      );
      this.store.removeLocally(target.record.id);
      this.recordToDelete.set(null);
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
