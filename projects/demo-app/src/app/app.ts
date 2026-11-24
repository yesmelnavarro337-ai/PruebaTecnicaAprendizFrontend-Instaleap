import { Component, signal } from '@angular/core';
import {
  ButtonSize,
  ButtonVariant,
  CardElevation,
  SelectOption,
  TableAction,
  TableColumn,
  UiButton,
  UiCard,
  UiSelect,
  UiTable,
} from '@instaleap/ui-lib';

/** Local demo type — no external domain knowledge required. */
interface Employee {
  readonly id: number;
  readonly name: string;
  readonly department: string;
  readonly salary: number;
  readonly active: boolean;
  readonly manager: string | null;
}

@Component({
  imports: [UiButton, UiCard, UiSelect, UiTable],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('demo-app');

  // Button state
  protected readonly variants: ButtonVariant[] = ['primary', 'secondary', 'danger'];
  protected readonly sizes: ButtonSize[] = ['sm', 'md', 'lg'];
  protected readonly lastAction = signal<string>('Ninguna');

  // Card state
  protected readonly cardElevations: CardElevation[] = ['flat', 'raised', 'outlined'];
  protected readonly cardAction = signal<string>('Ninguna');

  // Select state
  protected readonly filterOptions: SelectOption[] = [
    { label: 'Vivo (Alive)', value: 'alive' },
    { label: 'Muerto (Dead)', value: 'dead' },
    { label: 'Desconocido (Unknown)', value: 'unknown' },
  ];
  protected readonly selectedFilter = signal<string | null>(null);
  protected readonly selectAction = signal<string>('Ninguna');

  // Table state
  protected readonly tableColumns: readonly TableColumn<Employee>[] = [
    { key: 'id', header: 'ID' },
    { key: 'name', header: 'Nombre' },
    { key: 'department', header: 'Departamento' },
    { key: 'salary', header: 'Salario (COP)' },
    { key: 'active', header: 'Activo' },
    { key: 'manager', header: 'Manager' },
  ];

  private readonly allEmployees: readonly Employee[] = [
    { id: 1, name: 'Ana García', department: 'Ingeniería', salary: 7500000, active: true, manager: null },
    { id: 2, name: 'Carlos López', department: 'Diseño', salary: 6200000, active: true, manager: 'Ana García' },
    { id: 3, name: 'María Torres', department: 'Producto', salary: 8100000, active: false, manager: 'Ana García' },
    { id: 4, name: 'Juan Ramírez', department: 'Ingeniería', salary: 6800000, active: true, manager: 'Ana García' },
  ];

  protected readonly tableRows = signal<readonly Employee[]>(this.allEmployees);
  protected readonly tableLoading = signal(false);
  protected readonly tableError = signal<string | null>(null);
  protected readonly tableActionLog = signal<string>('Ninguna');

  protected onButtonClicked(label: string): void {
    this.lastAction.set(`Click en botón: ${label}`);
  }

  protected onCardHeaderClicked(cardTitle: string): void {
    this.cardAction.set(`Click en encabezado: ${cardTitle}`);
  }

  protected onSelectionChange(option: SelectOption): void {
    this.selectAction.set(`Opción seleccionada: ${option.label} (${option.value})`);
  }

  protected resetFilter(): void {
    this.selectedFilter.set(null);
    this.selectAction.set('Filtro reseteado a null (placeholder activo)');
  }

  protected onTableAction(event: TableAction<Employee>): void {
    this.tableActionLog.set(
      `Acción "${event.action}" sobre fila ID ${event.row.id}: ${event.row.name}`,
    );
  }

  protected setTableData(): void {
    this.tableLoading.set(false);
    this.tableError.set(null);
    this.tableRows.set(this.allEmployees);
  }

  protected setTableEmpty(): void {
    this.tableLoading.set(false);
    this.tableError.set(null);
    this.tableRows.set([]);
  }

  protected setTableLoading(): void {
    this.tableError.set(null);
    this.tableRows.set([]);
    this.tableLoading.set(true);
  }

  protected setTableError(): void {
    this.tableLoading.set(false);
    this.tableRows.set([]);
    this.tableError.set('Error 503: No se pudo conectar con el servidor de datos.');
  }
}
