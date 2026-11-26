import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppModal } from './modal';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppModal],
  template: `
    <app-modal [open]="isOpen()" label="Detalle de Prueba" (closed)="onClose()">
      <p>Contenido proyectado</p>
    </app-modal>
  `,
})
class ModalTestHost {
  readonly isOpen = signal(false);
  closedCalled = false;

  onClose(): void {
    this.closedCalled = true;
  }
}

describe('AppModal', () => {
  let fixture: ComponentFixture<ModalTestHost>;
  let host: ModalTestHost;
  let dialogEl: HTMLDialogElement;

  beforeAll(() => {
    // jsdom environment does not implement HTMLDialogElement.prototype.showModal / close
    // Providing documented stubs to simulate standard browser dialog behavior:
    if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
        Object.defineProperty(this, 'open', {
          configurable: true,
          get: () => true,
        });
      };
    }

    if (typeof HTMLDialogElement.prototype.close !== 'function') {
      HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        this.removeAttribute('open');
        Object.defineProperty(this, 'open', {
          configurable: true,
          get: () => false,
        });
      };
    }
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalTestHost],
    }).compileComponents();

    fixture = TestBed.createComponent(ModalTestHost);
    host = fixture.componentInstance;
    fixture.detectChanges();
    dialogEl = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
  });

  it('renders projected content and accessible aria-label', () => {
    expect(dialogEl.textContent).toContain('Contenido proyectado');
    expect(dialogEl.getAttribute('aria-label')).toBe('Detalle de Prueba');
  });

  it('opens dialog when open input becomes true', () => {
    expect(dialogEl.open).toBe(false);

    host.isOpen.set(true);
    fixture.detectChanges();

    expect(dialogEl.hasAttribute('open') || dialogEl.open).toBe(true);
  });

  it('emits closed event when clicking on backdrop (dialog element itself)', () => {
    host.isOpen.set(true);
    fixture.detectChanges();

    expect(host.closedCalled).toBe(false);

    // Simulate clicking on the backdrop (<dialog> element itself)
    dialogEl.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(host.closedCalled).toBe(true);
  });

  it('emits closed event on native cancel (Esc key)', () => {
    host.isOpen.set(true);
    fixture.detectChanges();

    expect(host.closedCalled).toBe(false);

    const cancelEvent = new Event('cancel', { cancelable: true });
    dialogEl.dispatchEvent(cancelEvent);
    fixture.detectChanges();

    expect(host.closedCalled).toBe(true);
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('locks body scroll on open and restores the previous inline value on close', () => {
    document.body.style.overflow = 'scroll';

    host.isOpen.set(true);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');

    host.isOpen.set(false);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('scroll');
  });

  it('restores body scroll when destroyed while open', () => {
    document.body.style.overflow = 'auto';

    host.isOpen.set(true);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');

    fixture.destroy();
    expect(document.body.style.overflow).toBe('auto');
  });

  it('does not leave body locked after two open and close cycles', () => {
    expect(document.body.style.overflow).toBe('');

    host.isOpen.set(true);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');

    host.isOpen.set(false);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('');

    host.isOpen.set(true);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');

    host.isOpen.set(false);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('');
  });
});
