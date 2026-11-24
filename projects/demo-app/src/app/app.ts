import { Component, signal } from '@angular/core';
import { ButtonSize, ButtonVariant, CardElevation, UiButton, UiCard } from '@instaleap/ui-lib';

@Component({
  imports: [UiButton, UiCard],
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

  protected onButtonClicked(label: string): void {
    this.lastAction.set(`Click en botón: ${label}`);
  }

  protected onCardHeaderClicked(cardTitle: string): void {
    this.cardAction.set(`Click en encabezado: ${cardTitle}`);
  }
}
