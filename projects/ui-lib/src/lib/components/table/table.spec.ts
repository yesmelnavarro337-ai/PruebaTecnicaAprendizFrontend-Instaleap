import { ChangeDetectionStrategy, Component, computed, signal, TemplateRef, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiTable } from './table';
import { TableAction, TableColumn } from './table.models';

interface Person {
  readonly id: number;
  readonly name: string;
  readonly age: number;
  readonly active: boolean;
  readonly address: { city: string } | null;
  readonly notes: string | null;
}

interface Product {
  readonly sku: string;
  readonly title: string;
  readonly price: number;
  readonly inStock: boolean;
  readonly tags: readonly string[] | null;
}

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiTable],
  template: `
    <ui-table
      [columns]="columns()"
      [rows]="rows()"
      [loading]="loading()"
      [emptyMessage]="emptyMessage()"
      [errorMessage]="errorMessage()"
      (actionTriggered)="onActionTriggered($event)"
    />
  `,
})
class PersonTestHostComponent {
  readonly columns = signal<readonly TableColumn<Person>[]>([
    { key: 'name', header: 'Nombre' },
    { key: 'age', header: 'Edad' },
    { key: 'active', header: 'Activo' },
    { key: 'notes', header: 'Notas' },
    { key: 'address', header: 'Dirección' },
  ]);

  readonly rows = signal<readonly Person[]>([
    { id: 1, name: 'Alice', age: 30, active: true, address: { city: 'Bogota' }, notes: null },
    { id: 2, name: 'Bob', age: 25, active: false, address: null, notes: 'VIP' },
  ]);

  readonly loading = signal(false);
  readonly emptyMessage = signal('No hay personas registradas');
  readonly errorMessage = signal<string | null>(null);

  lastAction: TableAction<Person> | null = null;

  onActionTriggered(action: TableAction<Person>): void {
    this.lastAction = action;
  }
}

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiTable],
  template: `
    <ui-table
      [columns]="columns()"
      [rows]="rows()"
    />
  `,
})
class ProductTestHostComponent {
  readonly columns = signal<readonly TableColumn<Product>[]>([
    { key: 'sku', header: 'SKU' },
    { key: 'title', header: 'Producto' },
    { key: 'price', header: 'Precio' },
    { key: 'inStock', header: 'Disponible' },
    { key: 'tags', header: 'Etiquetas' },
  ]);

  readonly rows = signal<readonly Product[]>([
    { sku: 'PROD-100', title: 'Laptop', price: 1200, inStock: true, tags: ['tech', 'pc'] },
  ]);
}

describe('UiTable', () => {
  describe('Person host', () => {
    let fixture: ComponentFixture<PersonTestHostComponent>;
    let host: PersonTestHostComponent;
    let rootEl: HTMLElement;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [PersonTestHostComponent],
      }).compileComponents();

      fixture = TestBed.createComponent(PersonTestHostComponent);
      host = fixture.componentInstance;
      rootEl = fixture.nativeElement;
      fixture.detectChanges();
    });

    it('renders headers and cells correctly', () => {
      const ths = rootEl.querySelectorAll('thead th');
      expect(ths.length).toBe(6); // 5 columns + 1 Acciones
      expect(ths[0].textContent?.trim()).toBe('Nombre');
      expect(ths[1].textContent?.trim()).toBe('Edad');
      expect(ths[2].textContent?.trim()).toBe('Activo');
      expect(ths[3].textContent?.trim()).toBe('Notas');
      expect(ths[4].textContent?.trim()).toBe('Dirección');
      expect(ths[5].textContent?.trim()).toBe('Acciones');

      const trs = rootEl.querySelectorAll('tbody tr');
      expect(trs.length).toBe(2);

      const firstRowTds = trs[0].querySelectorAll('td');
      expect(firstRowTds[0].textContent?.trim()).toBe('Alice');
      expect(firstRowTds[1].textContent?.trim()).toBe('30');
      expect(firstRowTds[2].textContent?.trim()).toBe('true');
    });

    it('formats numbers, booleans, and formats null, undefined, objects and arrays as em-dash', () => {
      const trs = rootEl.querySelectorAll('tbody tr');
      const firstRowTds = trs[0].querySelectorAll('td');
      // Alice: notes is null -> "—", address is object -> "—"
      expect(firstRowTds[3].textContent?.trim()).toBe('—');
      expect(firstRowTds[4].textContent?.trim()).toBe('—');

      const secondRowTds = trs[1].querySelectorAll('td');
      // Bob: active is false -> "false", notes is 'VIP' -> "VIP", address is null -> "—"
      expect(secondRowTds[0].textContent?.trim()).toBe('Bob');
      expect(secondRowTds[1].textContent?.trim()).toBe('25');
      expect(secondRowTds[2].textContent?.trim()).toBe('false');
      expect(secondRowTds[3].textContent?.trim()).toBe('VIP');
      expect(secondRowTds[4].textContent?.trim()).toBe('—');
    });

    it('renders 5 skeleton rows with animate-pulse, aria-busy and sr-only Cargando when loading is true', () => {
      host.loading.set(true);
      fixture.detectChanges();

      const tbody = rootEl.querySelector('tbody');
      expect(tbody?.getAttribute('aria-busy')).toBe('true');

      const skeletonTrs = tbody?.querySelectorAll('tr.animate-pulse');
      expect(skeletonTrs?.length).toBe(5);

      const srOnly = tbody?.querySelector('.sr-only');
      expect(srOnly?.textContent?.trim()).toBe('Cargando');

      // Thead header remains visible
      const ths = rootEl.querySelectorAll('thead th');
      expect(ths.length).toBe(6);
    });

    it('renders emptyMessage and SVG illustration when rows is empty', () => {
      host.rows.set([]);
      fixture.detectChanges();

      const tbody = rootEl.querySelector('tbody');
      const emptyRow = tbody?.querySelector('tr');
      expect(emptyRow).not.toBeNull();
      expect(emptyRow?.textContent).toContain('No hay personas registradas');

      // Colspan must be total columns (5 + 1 = 6)
      const td = emptyRow?.querySelector('td');
      expect(td?.getAttribute('colspan')).toBe('6');

      // SVG icon must be rendered
      const svg = td?.querySelector('svg');
      expect(svg).not.toBeNull();

      // Thead header remains visible
      const ths = rootEl.querySelectorAll('thead th');
      expect(ths.length).toBe(6);
    });

    it('renders errorMessage with role="alert" and warning SVG when errorMessage is present', () => {
      host.errorMessage.set('Error 500: Fallo de conexión con la base de datos');
      fixture.detectChanges();

      const tbody = rootEl.querySelector('tbody');
      const errorCell = tbody?.querySelector('[role="alert"]');
      expect(errorCell).not.toBeNull();
      expect(errorCell?.textContent).toContain('Error 500: Fallo de conexión con la base de datos');
      expect(errorCell?.closest('td')?.getAttribute('colspan')).toBe('6');

      const warningSvg = errorCell?.querySelector('svg');
      expect(warningSvg).not.toBeNull();

      // Thead header remains visible
      const ths = rootEl.querySelectorAll('thead th');
      expect(ths.length).toBe(6);
    });

    it('strictly enforces state priority: loading > errorMessage > empty rows > data', () => {
      // 1. Both loading, error, and rows exist -> loading must win
      host.rows.set([
        { id: 1, name: 'Alice', age: 30, active: true, address: null, notes: null },
      ]);
      host.errorMessage.set('Algún error crítico');
      host.loading.set(true);
      fixture.detectChanges();

      let tbody = rootEl.querySelector('tbody');
      expect(tbody?.querySelectorAll('tr.animate-pulse').length).toBe(5);
      expect(tbody?.querySelector('[role="alert"]')).toBeNull();

      // 2. Loading becomes false, error remains -> errorMessage must win over data rows
      host.loading.set(false);
      fixture.detectChanges();

      tbody = rootEl.querySelector('tbody');
      expect(tbody?.querySelector('[role="alert"]')).not.toBeNull();
      expect(tbody?.textContent).toContain('Algún error crítico');
      expect(tbody?.textContent).not.toContain('Alice');

      // 3. Error cleared, rows empty -> emptyMessage must win
      host.errorMessage.set(null);
      host.rows.set([]);
      fixture.detectChanges();

      tbody = rootEl.querySelector('tbody');
      expect(tbody?.textContent).toContain('No hay personas registradas');

      // 4. Data present -> data rows rendered
      host.rows.set([
        { id: 1, name: 'Alice', age: 30, active: true, address: null, notes: null },
      ]);
      fixture.detectChanges();

      tbody = rootEl.querySelector('tbody');
      expect(tbody?.textContent).toContain('Alice');
    });

    it('emits actionTriggered with view and delete and preserves exact row reference', () => {
      const originalRow = host.rows()[0];
      const viewButtons = rootEl.querySelectorAll('button[aria-label^="Ver fila"]');
      const deleteButtons = rootEl.querySelectorAll('button[aria-label^="Eliminar fila"]');

      expect(viewButtons.length).toBe(2);
      expect(deleteButtons.length).toBe(2);
      expect(viewButtons[0].getAttribute('aria-label')).toBe('Ver fila 1');
      expect(deleteButtons[0].getAttribute('aria-label')).toBe('Eliminar fila 1');
      expect(viewButtons[1].getAttribute('aria-label')).toBe('Ver fila 2');
      expect(deleteButtons[1].getAttribute('aria-label')).toBe('Eliminar fila 2');

      // Click Ver
      (viewButtons[0] as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(host.lastAction).not.toBeNull();
      expect(host.lastAction?.action).toBe('view');
      expect(host.lastAction?.row).toBe(originalRow);

      // Click Eliminar
      (deleteButtons[0] as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(host.lastAction?.action).toBe('delete');
      expect(host.lastAction?.row).toBe(originalRow);
    });

    it('type-checks column key existence against T at compile time', () => {
      const validCol: TableColumn<Person> = { key: 'name', header: 'Nombre' };
      expect(validCol.key).toBe('name');

      // @ts-expect-error key 'nonExistent' is not assignable to keyof Person & string
      const invalidCol: TableColumn<Person> = { key: 'nonExistent', header: 'Invalido' };
      expect(invalidCol.key).toBe('nonExistent');
    });
  });

  describe('Product host (second distinct row type)', () => {
    let fixture: ComponentFixture<ProductTestHostComponent>;
    let rootEl: HTMLElement;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [ProductTestHostComponent],
      }).compileComponents();

      fixture = TestBed.createComponent(ProductTestHostComponent);
      rootEl = fixture.nativeElement;
      fixture.detectChanges();
    });

    it('renders correctly with Product generic type and formats tags array as em-dash', () => {
      const ths = rootEl.querySelectorAll('thead th');
      expect(ths.length).toBe(6);
      expect(ths[0].textContent?.trim()).toBe('SKU');
      expect(ths[1].textContent?.trim()).toBe('Producto');

      const tds = rootEl.querySelectorAll('tbody tr td');
      expect(tds[0].textContent?.trim()).toBe('PROD-100');
      expect(tds[1].textContent?.trim()).toBe('Laptop');
      expect(tds[2].textContent?.trim()).toBe('1200');
      expect(tds[3].textContent?.trim()).toBe('true');
      // tags is string[] -> array formatted as em-dash
      expect(tds[4].textContent?.trim()).toBe('—');
    });
  });

  describe('Custom cell templates', () => {
    @Component({
      standalone: true,
      changeDetection: ChangeDetectionStrategy.OnPush,
      imports: [UiTable],
      template: `
        <ng-template #nameTpl let-person>
          <span class="custom-name">Custom: {{ person.name }} (ID: {{ person.id }})</span>
        </ng-template>

        <ui-table
          [columns]="columns()"
          [rows]="rows()"
        />
      `,
    })
    class CustomCellTestHostComponent {
      readonly nameTpl = viewChild.required<TemplateRef<{ readonly $implicit: Person }>>('nameTpl');

      readonly columns = computed<readonly TableColumn<Person>[]>(() => [
        { key: 'name', header: 'Nombre', cell: this.nameTpl() },
        { key: 'age', header: 'Edad' }, // Fallback sin plantilla
      ]);

      readonly rows = signal<readonly Person[]>([
        { id: 10, name: 'Charlie', age: 40, active: true, address: null, notes: null },
        { id: 20, name: 'Dana', age: 35, active: false, address: null, notes: null },
      ]);
    }

    let fixture: ComponentFixture<CustomCellTestHostComponent>;
    let rootEl: HTMLElement;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [CustomCellTestHostComponent],
      }).compileComponents();

      fixture = TestBed.createComponent(CustomCellTestHostComponent);
      rootEl = fixture.nativeElement;
      fixture.detectChanges();
    });

    it('(1) con cell, recibe $implicit = la fila original', () => {
      const customCells = rootEl.querySelectorAll('.custom-name');
      expect(customCells.length).toBe(2);
      expect(customCells[0].textContent).toBe('Custom: Charlie (ID: 10)');
      expect(customCells[1].textContent).toBe('Custom: Dana (ID: 20)');
    });

    it('(2) sin cell, texto igual que antes (fallback funcional)', () => {
      const rows = rootEl.querySelectorAll('tbody tr');
      expect(rows.length).toBe(2);

      const cellsRow1 = rows[0].querySelectorAll('td');
      // Columna 1 (Edad) sin cell renderiza string '40'
      expect(cellsRow1[1].textContent?.trim()).toBe('40');

      const cellsRow2 = rows[1].querySelectorAll('td');
      expect(cellsRow2[1].textContent?.trim()).toBe('35');
    });

    it('(3) columnas mezcladas: columna con cell y columna con fallback en la misma fila', () => {
      const firstRowTds = rootEl.querySelectorAll('tbody tr:first-child td');
      // Celda 0: personalizada
      expect(firstRowTds[0].querySelector('.custom-name')?.textContent).toBe('Custom: Charlie (ID: 10)');
      // Celda 1: fallback texto plano
      expect(firstRowTds[1].textContent?.trim()).toBe('40');
    });

    it('(4) las cabeceras <th> siguen asociadas correctamente con las columnas', () => {
      const ths = rootEl.querySelectorAll('thead th');
      expect(ths.length).toBe(3); // Nombre, Edad, Acciones
      expect(ths[0].textContent?.trim()).toBe('Nombre');
      expect(ths[1].textContent?.trim()).toBe('Edad');
      expect(ths[2].textContent?.trim()).toBe('Acciones');
    });
  });
});
