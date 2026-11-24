import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
} from '@angular/core';
import { SelectOption } from './select.models';

let nextSelectId = 0;

/**
 * Reusable accessible select dropdown component following the Instaleap design system.
 * Employs a styled native <select> element with two-way signal binding via model().
 */
@Component({
  selector: 'ui-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
  template: `
    <div class="flex flex-col gap-1.5 w-full">
      <label [for]="id" class="text-xs font-semibold text-on-surface tracking-wide">
        {{ label() }}
      </label>

      <div class="relative w-full">
        <select
          #sel
          [id]="id"
          [disabled]="isDisabled()"
          [attr.aria-busy]="loading()"
          class="w-full appearance-none rounded-md border border-border-strong bg-surface px-3 py-2 pr-10 text-sm text-on-surface shadow-sm transition-colors duration-150 hover:border-on-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-on-surface-muted disabled:border-border"
          (change)="onSelect(sel.value)"
        >
          <option value="" disabled hidden [selected]="value() === null">
            {{ placeholder() }}
          </option>

          @for (opt of options(); track opt.value) {
            <option [value]="opt.value" [selected]="value() === opt.value">
              {{ opt.label }}
            </option>
          }
        </select>

        <!-- Right icon container: loading spinner or chevron -->
        <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
          @if (loading()) {
            <svg
              class="motion-reduce:animate-none animate-spin h-4 w-4 text-on-surface-muted"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                class="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                stroke-width="4"
              ></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
          } @else {
            <svg
              class="h-4 w-4 text-on-surface-muted"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="2"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          }
        </div>
      </div>
    </div>
  `,
})
export class UiSelect {
  /**
   * Unique identifier for associating the label and select control.
   */
  protected readonly id = `ui-select-${++nextSelectId}`;

  /**
   * The list of options available for selection.
   */
  readonly options = input<SelectOption[]>([]);

  /**
   * The label text associated with the select element.
   */
  readonly label = input.required<string>();

  /**
   * Placeholder text displayed when no option is selected.
   */
  readonly placeholder = input<string>('Seleccione una opción');

  /**
   * Whether the select control is disabled. Supports boolean attribute shorthand (<ui-select disabled>).
   */
  readonly disabled = input(false, { transform: booleanAttribute });

  /**
   * Whether the select is loading. When loading, an inline spinner replaces the chevron and the control is disabled.
   */
  readonly loading = input(false, { transform: booleanAttribute });

  /**
   * Two-way bound model value containing the currently selected option value, or null if unselected.
   */
  readonly value = model<string | null>(null);

  /**
   * Event emitted when an option is selected, passing the complete SelectOption object.
   */
  readonly selectionChange = output<SelectOption>();

  /**
   * Computed boolean indicating if the select element should be disabled (either disabled or loading).
   */
  protected readonly isDisabled = computed(() => this.disabled() || this.loading());

  /**
   * Change handler for the native select element using local template ref.
   *
   * @param selectedValue The string value emitted by the native select.
   */
  protected onSelect(selectedValue: string): void {
    const found = this.options().find((opt) => opt.value === selectedValue);
    if (found) {
      this.value.set(found.value);
      this.selectionChange.emit(found);
    }
  }
}
