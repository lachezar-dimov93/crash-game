import { Injectable, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { CrashGameApi } from '../api/crash-game.api';
import { TransactionsHubService } from '../realtime/transactions-hub.service';
import { GameStore } from '../state/game.store';
import { runtimeConfig } from '../config/runtime-config';
import { ERoundLifecycleState } from '../types/models';

@Injectable({ providedIn: 'root' })
export class CrashGameService implements OnDestroy {
  private subs = new Subscription();

  constructor(
    private api: CrashGameApi,
    private signalR: TransactionsHubService,
    private store: GameStore
  ) {}

  init(): void {
    // Keep all integration wiring in one place:
    // UI stays presentational, store stays predictable, and this service coordinates side-effects.
    const hubUrl = `${runtimeConfig.hubUrl.replace(/\/$/, '')}/${runtimeConfig.hubName}`;
    this.signalR.connect(runtimeConfig.sessionToken, hubUrl);

    // Connection status gates UI actions: we don’t allow place bet / cashout while offline.
    this.subs.add(
      this.signalR.connectionStatus$.subscribe((status) => {
        this.store.setConnected(status === 'Connected');
      })
    );

    // Server-authoritative round state: phase + multiplier come from SignalR only.
    this.subs.add(
      this.signalR.activeRound$.subscribe((round) => {
        if (!round) return;

        this.store.setRound(round);

        // crash detection: round changed while a bet was active
        this.store.checkForCrash(round.roundReferenceId);

        // If round ends, actions will automatically be disabled by store gating rules.
        // We avoid forcefully clearing bet state here because back-end may still emit debitResult.
        const action = round.gameState.currentAction;
        if (
          action === ERoundLifecycleState.RoundFinished ||
          action === ERoundLifecycleState.RoundRecovered
        ) {
          // No-op: UI becomes unavailable via state rules
        }
      })
    );

    // creditResult confirms that the bet was actually accepted and provides betReferenceId.
    // REST "place bet" only confirms receipt; SignalR is the truth.
    this.subs.add(
      this.signalR.creditResult$.subscribe((msg) => {
        if (!msg) return;
        this.store.handleCreditResult(msg);
      })
    );

    // debitResult confirms cashout processing and updates balance.
    this.subs.add(
      this.signalR.debitResult$.subscribe((msg) => {
        if (!msg) return;
        this.store.handleDebitResult(msg);
      })
    );
  }

  placeBet(gameRoundId: number): void {
    this.store.setPendingAction('placingBet');

    // REST response does not mean the bet is placed.
    // The bet becomes confirmed only after creditResult is received via SignalR.
    this.api
      .requestPlaceBet(runtimeConfig.apiBaseUrl, runtimeConfig.sessionToken, {
        gameRoundId,
        amount: 1.0,
        isFreeBet: false,
        sequence: 0,
        betIndex: 0,
        autoCashoutMultiplier: undefined,
      })
      .subscribe({
        next: () => {
          // Intentionally empty: confirmation arrives via hub message.
        },
        error: () => {
          // If REST fails, we clear pending state so the user can retry.
          this.store.setPendingAction('none');
        },
      });
  }

  cashout(betReferenceId: string): void {
    this.store.setPendingAction('cashingOut');

    // Same rule as above: REST confirms receipt, actual cashout result comes via debitResult.
    this.api
      .requestCashout(runtimeConfig.apiBaseUrl, runtimeConfig.sessionToken, {
        betReferenceId,
        partialCashout: false,
        sequence: 1,
      })
      .subscribe({
        next: () => {
          // Intentionally empty: final state comes from SignalR.
        },
        error: () => {
          this.store.setPendingAction('none');
        },
      });
  }

  ngOnDestroy(): void {
    // Need to do a clean-up of SignalR subscriptions and the connection itself.
    this.subs.unsubscribe();
    this.signalR.disconnect();
  }
}
