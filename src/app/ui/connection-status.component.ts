import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { TransactionsHubService, ConnectionStatus } from '../realtime/transactions-hub.service';

@Component({
  selector: 'app-connection-status',
  standalone: true,
  template: `
    <div
      class="bar"
      [class.offline]="status === 'Offline'"
      [class.reconnecting]="status === 'Reconnecting'"
    >
      <span class="dot" aria-hidden="true"></span>
      <span class="text">{{ statusText }}</span>
    </div>
  `,
  styles: [
    `
      .bar {
        position: sticky;
        top: 0;
        z-index: 10;

        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;

        padding: 10px 12px;
        font-size: 13px;
        font-weight: 700;

        border-bottom: 1px solid rgba(0, 0, 0, 0.08);
        background: rgba(255, 255, 255, 0.85);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);

        color: rgba(17, 24, 39, 0.85);
      }

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #1b5e20;
        box-shadow: 0 0 0 3px rgba(27, 94, 32, 0.12);
        flex: 0 0 auto;
      }

      .text {
        line-height: 1;
      }

      /* Reconnecting */
      .bar.reconnecting .dot {
        background: #8d6e63;
        box-shadow: 0 0 0 3px rgba(141, 110, 99, 0.14);
      }

      /* Offline */
      .bar.offline .dot {
        background: #b71c1c;
        box-shadow: 0 0 0 3px rgba(183, 28, 28, 0.14);
      }

      @media (prefers-reduced-motion: reduce) {
        .bar {
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
      }
    `,
  ],
})
export class ConnectionStatusComponent implements OnInit, OnDestroy {
  status: ConnectionStatus = 'Offline';
  private sub?: Subscription;

  constructor(private signalR: TransactionsHubService) {}

  get statusText(): string {
    switch (this.status) {
      case 'Connected':
        return 'Connected';
      case 'Reconnecting':
        return 'Reconnecting...';
      case 'Offline':
        return 'Offline';
      default:
        return this.status;
    }
  }

  ngOnInit(): void {
    this.sub = this.signalR.connectionStatus$.subscribe((s) => {
      this.status = s;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
