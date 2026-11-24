import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AppExplorer } from './features/explorer/explorer';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppExplorer],
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('Rick and Morty Explorer');
}
