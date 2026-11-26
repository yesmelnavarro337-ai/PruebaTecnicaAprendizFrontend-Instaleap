import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiButton } from './button';
import { ButtonSize, ButtonVariant } from './button.models';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  template: `
    <ui-button
      [label]="label()"
      [variant]="variant()"
      [size]="size()"
      [disabled]="disabled()"
      [loading]="loading()"
      (clicked)="onClicked()"
    />
  `,
})
class TestHostComponent {
  readonly label = signal('Click me');
  readonly variant = signal<ButtonVariant>('primary');
  readonly size = signal<ButtonSize>('md');
  readonly disabled = signal(false);
  readonly loading = signal(false);

  clickCount = 0;

  onClicked(): void {
    this.clickCount++;
  }
}

describe('UiButton', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let nativeButton: HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    nativeButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  });

  it('should emit clicked when enabled and clicked', () => {
    nativeButton.click();
    expect(host.clickCount).toBe(1);
  });

  it('should NOT emit clicked when disabled', () => {
    host.disabled.set(true);
    fixture.detectChanges();

    expect(nativeButton.disabled).toBe(true);
    nativeButton.click();
    expect(host.clickCount).toBe(0);
  });

  it('should NOT emit clicked when loading', () => {
    host.loading.set(true);
    fixture.detectChanges();

    expect(nativeButton.disabled).toBe(true);
    expect(nativeButton.getAttribute('aria-busy')).toBe('true');
    nativeButton.click();
    expect(host.clickCount).toBe(0);
  });

  it('should show spinner SVG only when loading', () => {
    expect(fixture.nativeElement.querySelector('svg.animate-spin')).toBeNull();

    host.loading.set(true);
    fixture.detectChanges();

    const spinner = fixture.nativeElement.querySelector('svg.animate-spin');
    expect(spinner).not.toBeNull();
    expect(spinner?.getAttribute('aria-hidden')).toBe('true');

    host.loading.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('svg.animate-spin')).toBeNull();
  });

  it('should update classes when variant changes', () => {
    expect(nativeButton.className).toContain('bg-primary');

    host.variant.set('secondary');
    fixture.detectChanges();
    expect(nativeButton.className).toContain('bg-surface');
    expect(nativeButton.className).toContain('border-border-strong');
    expect(nativeButton.className).not.toContain('bg-primary');

    host.variant.set('danger');
    fixture.detectChanges();
    expect(nativeButton.className).toContain('bg-danger');
    expect(nativeButton.className).not.toContain('bg-surface');
  });
});
