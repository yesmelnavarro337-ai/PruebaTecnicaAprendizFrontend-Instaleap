import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ResourceType } from '../../core/models/api.model';

/** Shared aria-hidden icon set for the three API resource types. */
@Component({
  selector: 'app-resource-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (resource()) {
      @case ('character') {
        <svg
          class="h-5 w-5 shrink-0"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.25a7.5 7.5 0 0 1 15 0" />
        </svg>
      }
      @case ('episode') {
        <svg
          class="h-5 w-5 shrink-0"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 7.5 19 4l1.5 4L5.5 11.5 4 7.5Z" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M5.5 11.5v7.5A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-7.5M9 9l1.5 4M14 7.75l1.5 4" />
        </svg>
      }
      @case ('location') {
        <svg
          class="h-5 w-5 shrink-0"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="2"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM12 21s6.75-5.25 6.75-10.5a6.75 6.75 0 1 0-13.5 0C5.25 15.75 12 21 12 21Z" />
        </svg>
      }
    }
  `,
})
export class ResourceIcon {
  /** Resource whose icon should be rendered. */
  readonly resource = input.required<ResourceType>({ alias: 'resource' });
}
