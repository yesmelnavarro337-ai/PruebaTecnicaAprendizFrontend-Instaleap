import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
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
