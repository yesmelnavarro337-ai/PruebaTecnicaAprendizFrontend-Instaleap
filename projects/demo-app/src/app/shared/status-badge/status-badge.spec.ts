import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatusBadge } from './status-badge';
import { CharacterStatus } from '../../core/models/character.model';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusBadge],
  template: `<app-status-badge [status]="status()" />`,
})
class StatusBadgeHost {
  readonly status = signal<CharacterStatus | string>('Alive');
}

describe('StatusBadge', () => {
  let fixture: ComponentFixture<StatusBadgeHost>;
  let host: StatusBadgeHost;
  let rootEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusBadgeHost],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusBadgeHost);
    host = fixture.componentInstance;
    rootEl = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('renders "Vivo" with primary styling and aria-hidden indicator dot for Alive status', () => {
    host.status.set('Alive');
    fixture.detectChanges();

    const badge = rootEl.querySelector('app-status-badge');
    expect(badge?.textContent).toContain('Vivo');

    const container = badge?.querySelector('span');
    expect(container?.className).toContain('text-primary');

    const dot = badge?.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot?.className).toContain('bg-primary');
  });

  it('renders "Muerto" with danger-fg styling and aria-hidden indicator dot for Dead status', () => {
    host.status.set('Dead');
    fixture.detectChanges();

    const badge = rootEl.querySelector('app-status-badge');
    expect(badge?.textContent).toContain('Muerto');

    const container = badge?.querySelector('span');
    expect(container?.className).toContain('text-danger-fg');

    const dot = badge?.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot?.className).toContain('bg-danger-fg');
  });

  it('renders "Desconocido" with muted styling and aria-hidden indicator dot for unknown status', () => {
    host.status.set('unknown');
    fixture.detectChanges();

    const badge = rootEl.querySelector('app-status-badge');
    expect(badge?.textContent).toContain('Desconocido');

    const container = badge?.querySelector('span');
    expect(container?.className).toContain('text-on-surface-muted');

    const dot = badge?.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(dot?.className).toContain('bg-on-surface-muted');
  });
});
