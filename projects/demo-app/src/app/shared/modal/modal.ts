import { DOCUMENT } from '@angular/common';
import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Accessible modal dialog component wrapping the native HTML <dialog> element.
 * Provides native focus-trapping, Escape key dismissal, and inert backdrop overlay.
 */
@Component({
  selector: 'app-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dlg
      [attr.aria-label]="label()"
      class="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-xl border border-border-strong bg-surface p-0 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm fixed inset-0 m-auto focus-visible:outline-none"
      (click)="onBackdropClick($event)"
      (cancel)="onCancel($event)"
    >
      <div class="relative w-full p-6 text-on-surface">
        <ng-content />
      </div>
    </dialog>
  `,
})
export class AppModal {
  /**
   * Reference to the underlying HTMLDialogElement.
   */
  protected readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dlg');

  /**
   * Whether the modal is currently open.
   */
  readonly open = input(false, { transform: booleanAttribute });

  /**
   * Accessible aria-label describing the purpose of the dialog.
   */
  readonly label = input<string>('Modal Dialog');

  /**
   * Emitted when the modal requests closure (via Esc key or backdrop click).
   */
  readonly closed = output<void>();

  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private previousBodyOverflow: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.restoreBodyScroll());
    afterRenderEffect(() => {
      this.syncDialog();
    });
  }

  private syncDialog(): void {
    this.syncBodyScroll();

    const el = this.dialogRef()?.nativeElement;
    if (!el) {
      return;
    }

    if (this.open()) {
      if (!el.open) {
        if (typeof el.showModal === 'function') {
          el.showModal();
        } else {
          el.setAttribute('open', '');
        }
      }
    } else {
      if (el.open) {
        if (typeof el.close === 'function') {
          el.close();
        } else {
          el.removeAttribute('open');
        }
      }
    }
  }

  private syncBodyScroll(): void {
    const body = this.document.body;
    if (this.open()) {
      if (this.previousBodyOverflow === null) {
        this.previousBodyOverflow = body.style.overflow;
        body.style.overflow = 'hidden';
      }
      return;
    }
    this.restoreBodyScroll();
  }

  private restoreBodyScroll(): void {
    if (this.previousBodyOverflow === null) {
      return;
    }
    this.document.body.style.overflow = this.previousBodyOverflow;
    this.previousBodyOverflow = null;
  }

  /**
   * Handles clicking outside the modal content container (on the dialog backdrop).
   */
  protected onBackdropClick(event: MouseEvent): void {
    const dialogEl = this.dialogRef()?.nativeElement;
    if (event.target === dialogEl) {
      this.closed.emit();
    }
  }

  /**
   * Intercepts the native Escape cancellation event to delegate closing to parent state.
   */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }
}
