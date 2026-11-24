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
      <!-- Controls bar: Resource selector and Status filter -->
      <section class="rounded-xl border border-surface-200 bg-surface p-6 shadow-sm">
        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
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
              <p class="mt-2 text-xs font-medium text-surface-500">
                El filtro de estado solo está disponible para Characters.
              </p>
            }
          </div>
        </div>
      </section>

      <!-- Deletion audit log banner -->
      @if (lastDeletedSummary(); as summary) {
        <div class="flex items-center justify-between rounded-lg border border-danger-200 bg-danger-50 p-4 text-xs font-medium text-danger-800">
          <span>{{ summary }}</span>
          <button
            type="button"
            class="underline hover:text-danger-900"
            (click)="lastDeletedSummary.set(null)"
          >
            Cerrar aviso
          </button>
        </div>
      }

      <!-- Resource Table -->
      <section>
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
          <ui-card [title]="detail.record.name" elevation="outlined">
            <div class="mt-4 space-y-4 text-sm text-surface-700">
              @switch (detail.resource) {
                @case ('character') {
                  <div class="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                    <img
                      [src]="detail.record.image"
                      [alt]="detail.record.name"
                      class="h-32 w-32 rounded-lg border border-surface-200 object-cover shadow-sm"
                    />
                    <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                      <dt class="font-bold text-surface-900">ID:</dt>
                      <dd>{{ detail.record.id }}</dd>

                      <dt class="font-bold text-surface-900">Estado:</dt>
                      <dd>{{ detail.record.status }}</dd>

                      <dt class="font-bold text-surface-900">Especie:</dt>
                      <dd>{{ detail.record.species || '—' }}</dd>

                      <dt class="font-bold text-surface-900">Género:</dt>
                      <dd>{{ detail.record.gender || '—' }}</dd>

                      <dt class="font-bold text-surface-900">Tipo:</dt>
                      <dd>{{ detail.record.type || '—' }}</dd>

                      <dt class="font-bold text-surface-900">Origen:</dt>
                      <dd>{{ detail.record.origin.name || '—' }}</dd>

                      <dt class="font-bold text-surface-900">Ubicación:</dt>
                      <dd>{{ detail.record.location.name || '—' }}</dd>

                      <dt class="font-bold text-surface-900">Episodios:</dt>
                      <dd>{{ detail.record.episode.length }} apariciones</dd>

                      <dt class="font-bold text-surface-900">Fecha creación:</dt>
                      <dd>{{ detail.record.created }}</dd>
                    </dl>
                  </div>
                }
                @case ('episode') {
                  <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <dt class="font-bold text-surface-900">ID:</dt>
                    <dd>{{ detail.record.id }}</dd>

                    <dt class="font-bold text-surface-900">Código Episodio:</dt>
                    <dd>{{ detail.record.episode }}</dd>

                    <dt class="font-bold text-surface-900">Fecha de Emisión:</dt>
                    <dd>{{ detail.record.air_date }}</dd>

                    <dt class="font-bold text-surface-900">Personajes:</dt>
                    <dd>{{ detail.record.characters.length }} personajes</dd>

                    <dt class="font-bold text-surface-900">Fecha creación:</dt>
                    <dd>{{ detail.record.created }}</dd>
                  </dl>
                }
                @case ('location') {
                  <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <dt class="font-bold text-surface-900">ID:</dt>
                    <dd>{{ detail.record.id }}</dd>

                    <dt class="font-bold text-surface-900">Tipo:</dt>
                    <dd>{{ detail.record.type || '—' }}</dd>

                    <dt class="font-bold text-surface-900">Dimensión:</dt>
                    <dd>{{ detail.record.dimension || '—' }}</dd>

                    <dt class="font-bold text-surface-900">Residentes:</dt>
                    <dd>{{ detail.record.residents.length }} residentes</dd>

                    <dt class="font-bold text-surface-900">Fecha creación:</dt>
                    <dd>{{ detail.record.created }}</dd>
                  </dl>
                }
              }

              <div class="mt-6 flex justify-end pt-4 border-t border-surface-200">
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
            <h3 class="text-base font-bold text-danger-700">
              Confirmar Eliminación
            </h3>
            <p class="text-sm text-surface-700">
              ¿Está seguro de que desea eliminar
              <span class="font-semibold text-surface-900">"{{ toDelete.record.name }}"</span>
              (ID: {{ toDelete.record.id }})?
            </p>
            <p class="text-xs text-surface-500">
              Esta acción solo afectará el estado visual local en memoria y no modificará el servidor de Rick and Morty.
            </p>

            <div class="mt-6 flex justify-end gap-3 pt-4 border-t border-surface-200">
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
}
