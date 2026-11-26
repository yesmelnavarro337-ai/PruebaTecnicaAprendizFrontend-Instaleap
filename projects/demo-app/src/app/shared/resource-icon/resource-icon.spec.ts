import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResourceType } from '../../core/models/api.model';
import { ResourceIcon } from './resource-icon';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResourceIcon],
  template: `<app-resource-icon [resource]="resource()" />`,
})
class ResourceIconHost {
  readonly resource = signal<ResourceType>('character');
}

describe('ResourceIcon', () => {
  let fixture: ComponentFixture<ResourceIconHost>;
  let host: ResourceIconHost;
  let rootEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResourceIconHost],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourceIconHost);
    host = fixture.componentInstance;
    rootEl = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('renders one aria-hidden SVG with the shared viewBox and stroke-width for character', () => {
    host.resource.set('character');
    fixture.detectChanges();

    const icons = rootEl.querySelectorAll<SVGSVGElement>('app-resource-icon svg');
    expect(icons.length).toBe(1);
    expect(icons[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(icons[0]?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(icons[0]?.getAttribute('stroke-width')).toBe('2');
    expect(icons[0]?.classList.contains('h-5')).toBe(true);
    expect(icons[0]?.classList.contains('w-5')).toBe(true);
  });

  it('renders one aria-hidden SVG with the shared viewBox and stroke-width for episode', () => {
    host.resource.set('episode');
    fixture.detectChanges();

    const icons = rootEl.querySelectorAll<SVGSVGElement>('app-resource-icon svg');
    expect(icons.length).toBe(1);
    expect(icons[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(icons[0]?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(icons[0]?.getAttribute('stroke-width')).toBe('2');
    expect(icons[0]?.classList.contains('h-5')).toBe(true);
    expect(icons[0]?.classList.contains('w-5')).toBe(true);
  });

  it('renders one aria-hidden SVG with the shared viewBox and stroke-width for location', () => {
    host.resource.set('location');
    fixture.detectChanges();

    const icons = rootEl.querySelectorAll<SVGSVGElement>('app-resource-icon svg');
    expect(icons.length).toBe(1);
    expect(icons[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(icons[0]?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(icons[0]?.getAttribute('stroke-width')).toBe('2');
    expect(icons[0]?.classList.contains('h-5')).toBe(true);
    expect(icons[0]?.classList.contains('w-5')).toBe(true);
  });
});
