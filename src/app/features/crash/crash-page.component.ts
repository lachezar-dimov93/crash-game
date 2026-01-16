import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AsyncPipe, DecimalPipe } from '@angular/common';
import { GameStore, GameUiState } from '../../state/game.store';
import { CrashGameService } from '../../services/crash-game.service';

@Component({
  selector: 'app-crash-page',
  standalone: true,
  imports: [AsyncPipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vm$ | async; as vm) {
    <section class="page">
      <header class="header">
        <h1 class="title">Crash Game</h1>
      </header>

      <div class="grid">
        <div class="card">
          <div class="label">Round status</div>
          <div class="value">{{ roundStatus(vm) }}</div>
        </div>

        <div class="card">
          <div class="label">Balance</div>
          <div class="value">
            {{ vm.balance | number : '1.2-2' }}
          </div>
        </div>
      </div>

      @let mult = vm.round?.gameState?.multiplier ?? 1.0;

      <div class="card multiplier">
        <div class="label">Multiplier</div>
        <div class="multiplierValue">{{ mult | number : '1.2-2' }}x</div>
      </div>

      <button class="primaryBtn" [disabled]="!isActionEnabled(vm)" (click)="onPrimaryAction(vm)">
        {{ buttonText(vm) }}
      </button>

      @if (vm.lastOutcome === 'crashed') {
      <div class="hint">Crashed — you missed cashout</div>
      } @else if (vm.lastOutcome === 'cashedOut') {
      <div class="hint">Cashed out</div>
      } @else {
      <div class="hint">{{ buttonHint(vm) }}</div>
      }
    </section>
    } @else {
    <div style="padding: 16px;">Loading...</div>
    }
  `,
  styles: [
    `
      .page {
        max-width: 720px;
        margin: 0 auto;
        padding: 20px 16px;
        display: grid;
        gap: 14px;
        font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      }

      .header {
        display: grid;
        gap: 4px;
      }
      .title {
        margin: 0;
        font-size: 20px;
        font-weight: 800;
      }
      .subtitle {
        margin: 0;
        font-size: 13px;
        opacity: 0.7;
      }

      .grid {
        display: grid;
        gap: 12px;
        grid-template-columns: 1fr 1fr;
      }

      .card {
        border: 1px solid rgba(0, 0, 0, 0.08);
        border-radius: 14px;
        padding: 14px;
        background: rgba(255, 255, 255, 0.6);
      }

      .label {
        font-size: 12px;
        opacity: 0.7;
      }
      .value {
        font-size: 16px;
        font-weight: 700;
        margin-top: 4px;
      }

      .multiplier {
        padding: 18px;
      }
      .multiplierValue {
        margin-top: 6px;
        font-size: 44px;
        font-weight: 900;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
      }

      .primaryBtn {
        height: 48px;
        border-radius: 14px;
        border: 0;
        font-weight: 800;
        font-size: 15px;
        cursor: pointer;
        background: #111;
        color: #fff;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
        transition: box-shadow 140ms ease, opacity 140ms ease;
      }

      .primaryBtn:not(:disabled):hover {
        opacity: 0.96;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
      }

      .primaryBtn:not(:disabled):active {
        opacity: 0.92;
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
      }

      .primaryBtn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
        box-shadow: none;
      }

      .hint {
        min-height: 16px;
        font-size: 12px;
        opacity: 0.7;
        text-align: center;
      }

      @media (max-width: 520px) {
        .grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CrashPageComponent {
  private readonly store = inject(GameStore);
  private readonly service = inject(CrashGameService);

  readonly vm$ = this.store.vm$;

  roundStatus(vm: GameUiState): string {
    return this.store.getRoundPhaseLabel(vm);
  }

  buttonText(vm: GameUiState): string {
    return this.store.getPrimaryButtonText(vm);
  }

  isActionEnabled(vm: GameUiState): boolean {
    return this.store.canPlaceBet(vm) || this.store.canCashout(vm);
  }

  buttonHint(vm: GameUiState): string {
    return this.store.getPrimaryButtonHint(vm);
  }

  onPrimaryAction(vm: GameUiState): void {
    if (this.store.canPlaceBet(vm)) {
      const roundId = vm.round?.roundId;
      if (roundId == null) return;
      this.service.placeBet(roundId);
      return;
    }

    if (this.store.canCashout(vm)) {
      const betRef = vm.confirmedBetReferenceId;
      if (!betRef) return;
      this.service.cashout(betRef);
      return;
    }
  }
}
