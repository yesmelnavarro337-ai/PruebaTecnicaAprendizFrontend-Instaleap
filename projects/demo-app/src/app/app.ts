import { Component, signal } from '@angular/core';
import { ButtonSize, ButtonVariant, UiButton } from '@instaleap/ui-lib';

@Component({
  imports: [UiButton],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('demo-app');
  protected readonly variants: ButtonVariant[] = ['primary', 'secondary', 'danger'];
  protected readonly sizes: ButtonSize[] = ['sm', 'md', 'lg'];
  protected readonly lastAction = signal<string>('Ninguna');

  protected onButtonClicked(label: string): void {
    this.lastAction.set(`Click en: ${label}`);
  }
}
