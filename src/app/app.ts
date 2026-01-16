import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CrashGameService } from './services/crash-game.service';
import { ConnectionStatusComponent } from './ui/connection-status.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ConnectionStatusComponent],
  template: `
    <app-connection-status />
    <main style="padding: 16px; max-width: 720px; margin: 0 auto;">
      <router-outlet />
    </main>
  `,
})
export class App implements OnInit {
  constructor(private service: CrashGameService) {}

  ngOnInit(): void {
    this.service.init();
  }
}
