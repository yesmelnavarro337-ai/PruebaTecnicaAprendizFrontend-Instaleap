import { Component, signal } from '@angular/core';
import {
  ButtonSize,
  ButtonVariant,
  CardElevation,
  SelectOption,
  UiButton,
  UiCard,
  UiSelect,
} from '@instaleap/ui-lib';

@Component({
  imports: [UiButton, UiCard, UiSelect],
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
}
