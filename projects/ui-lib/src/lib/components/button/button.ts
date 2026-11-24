import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { ButtonSize, ButtonVariant } from './button.models';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover focus-visible:ring-ring focus-visible:ring-offset-surface',
  secondary:
    'bg-surface text-on-surface border border-border-strong hover:bg-surface-muted focus-visible:ring-ring focus-visible:ring-offset-surface',
  danger:
    'bg-danger text-on-danger hover:bg-danger-hover focus-visible:ring-ring focus-visible:ring-offset-surface',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-base gap-2.5',
};

const SPINNER_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
};

const BASE_CLASSES =
  'inline-flex items-center justify-center font-medium rounded-md transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * Reusable button component following the Instaleap design system.
 * Built with signal-based inputs/outputs and OnPush change detection.
 */
@Component({
  selector: 'ui-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block',
  },
  template: `
    <button
      type="button"
      [disabled]="blocked()"
      [attr.aria-busy]="loading()"
      [class]="buttonClasses()"
      (click)="handleClick()"
    >
      @if (loading()) {
        <svg
          class="motion-reduce:animate-none animate-spin"
          [class]="spinnerClasses()"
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
      }
      <span>{{ label() }}</span>
    </button>
  `,
})
export class UiButton {
  /**
   * The text label displayed inside the button.
   */
  readonly label = input.required<string>();

  /**
   * Visual variant of the button: 'primary', 'secondary', or 'danger'.
   */
  readonly variant = input<ButtonVariant>('primary');

  /**
   * Size of the button: 'sm', 'md', or 'lg'.
   */
  readonly size = input<ButtonSize>('md');

  /**
   * Whether the button is disabled. Supports boolean attribute shorthand (<ui-button disabled>).
   */
  readonly disabled = input(false, { transform: booleanAttribute });

  /**
   * Whether the button is in a loading state. When loading, an inline spinner is shown and clicks are blocked.
   */
  readonly loading = input(false, { transform: booleanAttribute });

  /**
   * Event emitted when the button is clicked and not blocked (neither disabled nor loading).
   */
  readonly clicked = output<void>();

  /**
   * Computed boolean indicating if interactions are blocked (disabled or loading).
   */
  protected readonly blocked = computed(() => this.disabled() || this.loading());

  /**
   * Computed string of Tailwind CSS classes for the native button.
   */
  protected readonly buttonClasses = computed(() => {
    return `${BASE_CLASSES} ${VARIANT_CLASSES[this.variant()]} ${SIZE_CLASSES[this.size()]}`;
  });

  /**
   * Computed string of Tailwind CSS classes for the inline SVG spinner.
   */
  protected readonly spinnerClasses = computed(() => SPINNER_SIZE_CLASSES[this.size()]);

  /**
   * Internal click event handler. Emits clicked only if not blocked.
   */
  protected handleClick(): void {
    if (!this.blocked()) {
      this.clicked.emit();
    }
  }
}
