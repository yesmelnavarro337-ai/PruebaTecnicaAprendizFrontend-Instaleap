import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { TableAction, TableActionType, TableColumn } from './table.models';

/**
 * Helper function to safely format a cell value into a displayable string.
 * Primitives (string, number, boolean, bigint) are stringified.
 * null, undefined, objects and arrays are formatted as an em-dash ('—').
 */
function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) {
    return '—';
  }
  if (
    typeof val === 'string' ||
    typeof val === 'number' ||
    typeof val === 'boolean' ||
    typeof val === 'bigint'
  ) {
    return String(val);
  }
  return '—';
}

/**
 * Internal view-model structure for a rendered row, avoiding method calls in templates.
 */
interface RenderedRow<T> {
  readonly row: T;
  readonly index: number;
  readonly cells: readonly string[];
}

/**
 * Generic data table component following the Instaleap design system.
 * Features semantic HTML table structure, accessible actions, skeleton loading,
 * error banner, empty state, and responsive horizontal scrolling.
 */
@Component({
  selector: 'ui-table',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
  template: `
    <div class="w-full overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
      <table class="min-w-full divide-y divide-border text-left text-sm text-on-surface">
        <thead class="bg-surface-muted text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
          <tr>
            @for (col of columns(); track col.key) {
              <th scope="col" class="px-4 py-3">
                {{ col.header }}
              </th>
            }
            <th scope="col" class="px-4 py-3 text-right">
              Acciones
            </th>
          </tr>
        </thead>

        <tbody class="divide-y divide-border-muted bg-surface" [attr.aria-busy]="loading()">
          @if (loading()) {
            <!-- 5 Skeleton loading rows -->
            @for (dummy of skeletonRows; track $index) {
              <tr class="motion-reduce:animate-none animate-pulse">
                @for (col of columns(); track col.key; let firstCol = $first) {
                  <td class="px-4 py-3.5">
                    <div class="h-4 w-3/4 rounded bg-surface-muted">
                      @if (firstCol && $index === 0) {
                        <span class="sr-only">Cargando</span>
                      }
                    </div>
                  </td>
                }
                <td class="px-4 py-3.5 text-right">
                  <div class="inline-flex items-center justify-end gap-2">
                    <div class="h-6 w-10 rounded bg-surface-muted"></div>
                    <div class="h-6 w-14 rounded bg-surface-muted"></div>
                  </div>
                </td>
              </tr>
            }
          } @else if (errorMessage()) {
            <!-- Error state -->
            <tr>
              <td [attr.colspan]="totalColspan()" class="px-6 py-12 text-center">
                <div class="flex flex-col items-center justify-center gap-2" role="alert">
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
                    {{ errorMessage() }}
                  </p>
                </div>
              </td>
            </tr>
          } @else if (renderedRows().length === 0) {
            <!-- Empty state -->
            <tr>
              <td [attr.colspan]="totalColspan()" class="px-6 py-12 text-center">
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
              </td>
            </tr>
          } @else {
            <!-- Data rows -->
            @for (r of renderedRows(); track r.row) {
              <tr class="transition-colors duration-150 hover:bg-surface-muted">
                @for (col of columns(); track col.key; let colIdx = $index) {
                  <td class="px-4 py-3 whitespace-nowrap">
                    @if (col.cell) {
                      <ng-container
                        *ngTemplateOutlet="col.cell; context: { $implicit: r.row }"
                      />
                    } @else {
                      {{ r.cells[colIdx] }}
                    }
                  </td>
                }
                <td class="px-4 py-3 text-right whitespace-nowrap">
                  <div class="inline-flex items-center justify-end gap-2">
                    <button
                      type="button"
                      [attr.aria-label]="'Ver fila ' + (r.index + 1)"
                      (click)="onAction('view', r.row)"
                      class="rounded px-2.5 py-1 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150"
                    >
                      Ver
                    </button>
                    <button
                      type="button"
                      [attr.aria-label]="'Eliminar fila ' + (r.index + 1)"
                      (click)="onAction('delete', r.row)"
                      class="rounded px-2.5 py-1 text-xs font-semibold text-danger-fg bg-danger/10 hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150"
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            }
          }
        </tbody>
      </table>
    </div>
  `,
})
export class UiTable<T extends object> {
  /**
   * Column definitions determining headers, displayed keys, and order.
   */
  readonly columns = input.required<readonly TableColumn<T>[]>();

  /**
   * Array of row items conforming to generic type T.
   */
  readonly rows = input<readonly T[]>([]);

  /**
   * Loading state. When true, renders 5 skeleton rows and sets aria-busy.
   */
  readonly loading = input(false, { transform: booleanAttribute });

  /**
   * Message displayed when there are no rows and no error.
   */
  readonly emptyMessage = input<string>('No hay resultados');

  /**
   * Error message displayed in an alert banner if not null and loading is false.
   */
  readonly errorMessage = input<string | null>(null);

  /**
   * Emitted when a row action button (Ver or Eliminar) is clicked.
   */
  readonly actionTriggered = output<TableAction<T>>();

  /**
   * Static list of indices for rendering 5 skeleton rows.
   */
  protected readonly skeletonRows: readonly number[] = [0, 1, 2, 3, 4];

  /**
   * Total colspan across columns plus the actions column.
   */
  protected readonly totalColspan = computed(() => this.columns().length + 1);

  /**
   * Pre-computed list of rendered rows with formatted cell strings.
   * Ensures that cell formatting logic is never executed per-cell in the template.
   */
  protected readonly renderedRows = computed<readonly RenderedRow<T>[]>(() => {
    const cols = this.columns();
    return this.rows().map((row, index) => {
      const cells = cols.map((col) => formatCellValue(row[col.key]));
      return { row, index, cells };
    });
  });

  /**
   * Dispatches the actionTriggered output with the specified action and exact row reference.
   *
   * @param action The triggered action type.
   * @param row The target row object reference.
   */
  protected onAction(action: TableActionType, row: T): void {
    this.actionTriggered.emit({ action, row });
  }
}
