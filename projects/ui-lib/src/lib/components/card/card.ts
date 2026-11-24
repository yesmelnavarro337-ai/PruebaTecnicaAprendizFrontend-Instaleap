import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CardElevation } from './card.models';

const ELEVATION_CLASSES: Record<CardElevation, string> = {
  flat: 'bg-surface',
  raised: 'bg-surface shadow-md',
  outlined: 'bg-surface border border-border-strong',
};

const BASE_CARD_CLASSES = 'rounded-lg overflow-hidden transition-shadow duration-200';

/**
 * Reusable card component following the Instaleap design system.
 * Features a semantic heading button and single content projection slot.
 */
@Component({
  selector: 'ui-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    <section [class]="cardClasses()">
      <h3 class="m-0 p-0 text-base font-semibold leading-normal">
        <button
          type="button"
          class="w-full text-left p-4 transition-colors duration-150 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          (click)="headerClicked.emit()"
        >
          <span class="block text-base font-bold text-on-surface">{{ title() }}</span>
          @if (subtitle()) {
            <span class="block text-xs text-on-surface-muted mt-1">{{ subtitle() }}</span>
          }
        </button>
      </h3>
      <div class="p-4 pt-0 text-on-surface">
        <ng-content />
      </div>
    </section>
  `,
})
export class UiCard {
  /**
   * The primary title text displayed in the card header.
   */
  readonly title = input.required<string>();

  /**
   * Optional subtitle text displayed below the title.
   */
  readonly subtitle = input<string | null>(null);

  /**
   * Visual elevation level of the card: 'flat', 'raised', or 'outlined'.
   */
  readonly elevation = input<CardElevation>('raised');

  /**
   * Event emitted when the card header button is clicked.
   */
  readonly headerClicked = output<void>();

  /**
   * Computed string of Tailwind CSS classes for the card section container.
   */
  protected readonly cardClasses = computed(() => {
    return `${BASE_CARD_CLASSES} ${ELEVATION_CLASSES[this.elevation()]}`;
  });
}
