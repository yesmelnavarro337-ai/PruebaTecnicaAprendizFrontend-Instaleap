import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiSelect } from './select';
import { SelectOption } from './select.models';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiSelect],
  template: `
    <ui-select
      [label]="label()"
      [options]="options()"
      [placeholder]="placeholder()"
      [disabled]="disabled()"
      [loading]="loading()"
      [(value)]="selectedValue"
      (selectionChange)="onSelectionChange($event)"
    />
  `,
})
class TestHostComponent {
  readonly label = signal('Status');
  readonly options = signal<SelectOption[]>([
    { label: 'Vivo', value: 'alive' },
    { label: 'Muerto', value: 'dead' },
    { label: 'Desconocido', value: 'unknown' },
  ]);
  readonly placeholder = signal('Seleccione estado');
  readonly disabled = signal(false);
  readonly loading = signal(false);
  readonly selectedValue = signal<string | null>(null);

  emittedOption: SelectOption | null = null;

  onSelectionChange(opt: SelectOption): void {
    this.emittedOption = opt;
  }
}

describe('UiSelect', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let nativeSelect: HTMLSelectElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    nativeSelect = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  });

  it('renders all options plus the placeholder option', () => {
    const options = nativeSelect.querySelectorAll('option');
    // 1 placeholder + 3 options = 4 total
    expect(options.length).toBe(4);
    expect(options[0].textContent?.trim()).toBe('Seleccione estado');
    expect(options[1].textContent?.trim()).toBe('Vivo');
    expect(options[1].value).toBe('alive');
    expect(options[2].textContent?.trim()).toBe('Muerto');
    expect(options[2].value).toBe('dead');
    expect(options[3].textContent?.trim()).toBe('Desconocido');
    expect(options[3].value).toBe('unknown');
  });

  it('shows placeholder as selected when value is null', () => {
    expect(host.selectedValue()).toBeNull();
    const placeholderOption = nativeSelect.querySelector('option[disabled]') as HTMLOptionElement;
    expect(placeholderOption.selected).toBe(true);
  });

  it('reflects an initial value from host signal', async () => {
    host.selectedValue.set('dead');
    fixture.detectChanges();
    await fixture.whenStable();

    const deadOption = nativeSelect.querySelector('option[value="dead"]') as HTMLOptionElement;
    expect(deadOption.selected).toBe(true);
    expect(nativeSelect.value).toBe('dead');
  });

  it('emits selectionChange with full object AND updates parent model on change', () => {
    nativeSelect.value = 'alive';
    nativeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(host.selectedValue()).toBe('alive');
    expect(host.emittedOption).toEqual({ label: 'Vivo', value: 'alive' });
  });

  it('disables native select when disabled or loading', () => {
    expect(nativeSelect.disabled).toBe(false);

    host.disabled.set(true);
    fixture.detectChanges();
    expect(nativeSelect.disabled).toBe(true);

    host.disabled.set(false);
    host.loading.set(true);
    fixture.detectChanges();
    expect(nativeSelect.disabled).toBe(true);
    expect(nativeSelect.getAttribute('aria-busy')).toBe('true');
  });

  it('resets to placeholder when value is set back to null', async () => {
    // First select an option
    nativeSelect.value = 'unknown';
    nativeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.selectedValue()).toBe('unknown');

    // Reset value from parent
    host.selectedValue.set(null);
    fixture.detectChanges();
    await fixture.whenStable();

    const placeholderOption = nativeSelect.querySelector('option[disabled]') as HTMLOptionElement;
    expect(placeholderOption.selected).toBe(true);
  });
});
