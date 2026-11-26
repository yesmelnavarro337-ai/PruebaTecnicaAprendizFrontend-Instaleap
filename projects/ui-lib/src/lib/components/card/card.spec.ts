import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiCard } from './card';
import { CardElevation } from './card.models';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiCard],
  template: `
    <ui-card
      [title]="title()"
      [subtitle]="subtitle()"
      [elevation]="elevation()"
      (headerClicked)="onHeaderClicked()"
    >
      <p class="test-projected-content">Contenido de prueba proyectado</p>
    </ui-card>
  `,
})
class TestHostComponent {
  readonly title = signal('Card Title');
  readonly subtitle = signal<string | null>(null);
  readonly elevation = signal<CardElevation>('raised');

  headerClickCount = 0;

  onHeaderClicked(): void {
    this.headerClickCount++;
  }
}

describe('UiCard', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  it('shows the title', () => {
    host.title.set('Custom Title');
    fixture.detectChanges();

    const titleEl = element.querySelector('h3 button span');
    expect(titleEl?.textContent?.trim()).toBe('Custom Title');
  });

  it('shows subtitle only when not null or empty', () => {
    let subtitleSpans = element.querySelectorAll('h3 button span');
    expect(subtitleSpans.length).toBe(1);

    host.subtitle.set('Card Subtitle');
    fixture.detectChanges();
    subtitleSpans = element.querySelectorAll('h3 button span');
    expect(subtitleSpans.length).toBe(2);
    expect(subtitleSpans[1].textContent?.trim()).toBe('Card Subtitle');

    host.subtitle.set(null);
    fixture.detectChanges();
    subtitleSpans = element.querySelectorAll('h3 button span');
    expect(subtitleSpans.length).toBe(1);

    host.subtitle.set('');
    fixture.detectChanges();
    subtitleSpans = element.querySelectorAll('h3 button span');
    expect(subtitleSpans.length).toBe(1);
  });

  it('emits headerClicked when header button is clicked', () => {
    const button = element.querySelector('h3 button') as HTMLButtonElement;
    expect(host.headerClickCount).toBe(0);

    button.click();
    expect(host.headerClickCount).toBe(1);

    button.click();
    expect(host.headerClickCount).toBe(2);
  });

  it('renders projected content correctly via ng-content', () => {
    const projected = element.querySelector('.test-projected-content');
    expect(projected).not.toBeNull();
    expect(projected?.textContent?.trim()).toBe('Contenido de prueba proyectado');
  });

  it('updates container classes when elevation changes', () => {
    const section = element.querySelector('section') as HTMLElement;

    // Default: 'raised'
    expect(section.className).toContain('shadow-md');
    expect(section.className).not.toContain('border-border-strong');

    // Change to 'outlined'
    host.elevation.set('outlined');
    fixture.detectChanges();
    expect(section.className).toContain('border-border-strong');
    expect(section.className).not.toContain('shadow-md');

    // Change to 'flat'
    host.elevation.set('flat');
    fixture.detectChanges();
    expect(section.className).toContain('bg-surface');
    expect(section.className).not.toContain('shadow-md');
    expect(section.className).not.toContain('border-border-strong');
  });
});
