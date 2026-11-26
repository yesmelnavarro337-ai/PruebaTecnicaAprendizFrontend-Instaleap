import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusFilter } from '../../core/models/api.model';
import { CharacterStatus } from '../../core/models/character.model';
import { STATUS_LABELS } from '../../features/explorer/resource-config';

/**
 * Visual presentation classes per character status.
 */
interface StatusStyle {
  readonly container: string;
  readonly dot: string;
}

const STATUS_STYLES: Readonly<Record<CharacterStatus, StatusStyle>> = {
  Alive: {
    container: 'bg-primary/10 text-primary border-primary/20',
    dot: 'bg-primary',
  },
  Dead: {
    container: 'bg-danger/10 text-danger-fg border-danger-fg/20',
    dot: 'bg-danger-fg',
  },
  unknown: {
    container: 'bg-surface-muted/60 text-on-surface-muted border-border',
    dot: 'bg-on-surface-muted',
  },
};

const DEFAULT_STYLE: StatusStyle = {
  container: 'bg-surface-muted/60 text-on-surface-muted border-border',
  dot: 'bg-on-surface-muted',
};

const EMPTY_STATUS_FILTER_DOT_CLASSES =
  'border border-on-surface-muted text-on-surface-muted';

/**
 * Dot classes for the status filter, sourced from the same styles of the badge.
 *
 * @param filter Active status filter, or null when no filter is applied.
 * @returns Tailwind classes for the filter dot.
 */
export function statusFilterDotClasses(filter: StatusFilter | null): string {
  if (filter === null) {
    return EMPTY_STATUS_FILTER_DOT_CLASSES;
  }
  if (filter === 'alive') {
    return STATUS_STYLES.Alive.dot;
  }
  if (filter === 'dead') {
    return STATUS_STYLES.Dead.dot;
  }
  return STATUS_STYLES.unknown.dot;
}

/**
 * Single source of truth for status-driven avatar ring colors.
 * Maps each canonical character status to its Tailwind ring color class.
 */
export const STATUS_RING_CLASSES: Readonly<Record<CharacterStatus, string>> = {
  Alive: 'ring-primary',
  Dead: 'ring-danger-fg',
  unknown: 'ring-on-surface-muted',
};

const DEFAULT_RING_CLASS = 'ring-border';
const RING_BASE_CLASSES = 'ring-2 ring-offset-2 ring-offset-surface';

/**
 * Builds the ring classes for a character status.
 *
 * @param status Raw status value coming from the API.
 * @returns Ring color classes followed by the shared ring base classes.
 */
export function statusRingClasses(status: CharacterStatus | string): string {
  if (status === 'Alive' || status === 'Dead' || status === 'unknown') {
    return `${STATUS_RING_CLASSES[status]} ${RING_BASE_CLASSES}`;
  }
  return `${DEFAULT_RING_CLASS} ${RING_BASE_CLASSES}`;
}

/**
 * Accessible semantic status badge component.
 * Displays localized text alongside an aria-hidden dot indicator.
 * Status information is conveyed primarily through readable text, never color alone.
 */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium {{ style().container }}"
    >
      <span
        aria-hidden="true"
        class="h-1.5 w-1.5 rounded-full {{ style().dot }}"
      ></span>
      <span>{{ label() }}</span>
    </span>
  `,
})
export class StatusBadge {
  /** Raw character status string from API (e.g. 'Alive', 'Dead', 'unknown'). */
  readonly status = input.required<CharacterStatus | string>();

  /** Localized Spanish label from canonical STATUS_LABELS mapping. */
  readonly label = computed<string>(() => {
    const s = this.status();
    if (s === 'Alive' || s === 'Dead' || s === 'unknown') {
      return STATUS_LABELS[s];
    }
    return s ?? 'Desconocido';
  });

  /** Style classes matching current status. */
  readonly style = computed<StatusStyle>(() => {
    const s = this.status();
    if (s === 'Alive' || s === 'Dead' || s === 'unknown') {
      return STATUS_STYLES[s];
    }
    return DEFAULT_STYLE;
  });
}
