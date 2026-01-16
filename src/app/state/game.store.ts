import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import {
  ERoundLifecycleState,
  IActiveRoundState,
  IGameBetStateTransactionData,
} from '../types/models';

export type PendingAction = 'none' | 'placingBet' | 'cashingOut';

export interface GameUiState {
  round: IActiveRoundState | null;
  balance: number;
  isConnected: boolean;

  // Bet lifecycle
  confirmedBetReferenceId: string | null;

  // Track which round the current bet belongs to (for crash detection)
  activeBetRoundReferenceId: string | null;

  // Last outcome shown to the user
  lastOutcome: 'none' | 'cashedOut' | 'crashed';

  // pending UI state
  pendingAction: PendingAction;

  // idempotency
  lastProcessedSequenceByBetRef: Record<string, number>;
}
@Injectable({ providedIn: 'root' })
export class GameStore {
  private readonly state$ = new BehaviorSubject<GameUiState>({
    round: null,
    balance: 100.0,
    isConnected: false,
    confirmedBetReferenceId: null,
    activeBetRoundReferenceId: null,
    lastOutcome: 'none',
    pendingAction: 'none',
    lastProcessedSequenceByBetRef: {},
  });

  readonly vm$ = this.state$.asObservable();

  private outcomeTimer: ReturnType<typeof setTimeout> | null = null;

  private showOutcome(outcome: 'crashed' | 'cashedOut'): void {
    if (this.outcomeTimer) clearTimeout(this.outcomeTimer);

    this.patch({ lastOutcome: outcome });

    this.outcomeTimer = setTimeout(() => {
      this.patch({ lastOutcome: 'none' });
      this.outcomeTimer = null;
    }, 2500);
  }

  setConnected(isConnected: boolean): void {
    this.patch({ isConnected });
  }

  setRound(round: IActiveRoundState): void {
    this.patch({ round });
  }

  setBalance(balance: number): void {
    this.patch({ balance });
  }

  setPendingAction(pendingAction: PendingAction): void {
    this.patch({ pendingAction });
  }

  setConfirmedBetReferenceId(betReferenceId: string | null): void {
    this.patch({ confirmedBetReferenceId: betReferenceId });
  }

  // helpers
  getRoundPhaseLabel(state: GameUiState): string {
    const action = state.round?.gameState.currentAction;
    if (action === ERoundLifecycleState.RoundCreated) return 'Betting phase';
    if (action === ERoundLifecycleState.RoundRunning) return 'Multiplier updating';
    if (action === ERoundLifecycleState.RoundRecovered) return 'Round recovered';
    if (action === ERoundLifecycleState.RoundFinished) return 'Round finished';
    return 'No round';
  }

  canPlaceBet(state: GameUiState): boolean {
    return (
      state.isConnected &&
      state.pendingAction === 'none' &&
      state.round?.gameState.currentAction === ERoundLifecycleState.RoundCreated &&
      state.confirmedBetReferenceId === null
    );
  }

  canCashout(state: GameUiState): boolean {
    return (
      state.isConnected &&
      state.pendingAction === 'none' &&
      state.round?.gameState.currentAction === ERoundLifecycleState.RoundRunning &&
      !!state.confirmedBetReferenceId
    );
  }

  checkForCrash(currentRoundReferenceId: string): void {
    const s = this.state$.value;

    const hadActiveBet = !!s.confirmedBetReferenceId && !!s.activeBetRoundReferenceId;

    const roundChanged =
      s.activeBetRoundReferenceId !== null &&
      s.activeBetRoundReferenceId !== currentRoundReferenceId;

    if (hadActiveBet && roundChanged) {
      // Bet was active but round rolled over without a successful cashout
      this.patch({
        confirmedBetReferenceId: null,
        activeBetRoundReferenceId: null,
        pendingAction: 'none',
      });
      this.showOutcome('crashed');
    }
  }

  getPrimaryButtonHint(state: GameUiState): string {
    if (!state.isConnected) return 'Reconnecting...';

    if (state.pendingAction === 'placingBet') return 'Waiting for bet confirmation...';
    if (state.pendingAction === 'cashingOut') return 'Waiting for cashout confirmation...';

    const action = state.round?.gameState.currentAction;

    if (action === ERoundLifecycleState.RoundRunning && !state.confirmedBetReferenceId) {
      return 'Betting opens next round';
    }

    if (action === ERoundLifecycleState.RoundCreated && !state.confirmedBetReferenceId) {
      return 'Betting is open';
    }

    if (action === ERoundLifecycleState.RoundRunning && state.confirmedBetReferenceId) {
      return 'Cash out before crash';
    }

    return '';
  }

  getPrimaryButtonText(state: GameUiState): string {
    if (!state.isConnected) return 'Offline';
    if (state.pendingAction === 'placingBet') return 'Placing...';
    if (state.pendingAction === 'cashingOut') return 'Cashing out...';

    if (this.canPlaceBet(state)) return 'Place Bet (1.00)';
    if (this.canCashout(state)) return 'Cashout';

    const action = state.round?.gameState.currentAction;
    if (action === ERoundLifecycleState.RoundRunning) return 'Next round';

    return 'Next round';
  }

  handleCreditResult(msg: IGameBetStateTransactionData): void {
    if (!msg.success) {
      this.patch({ pendingAction: 'none' });
      return;
    }

    if (this.isDuplicate(msg)) return;

    this.patch({
      balance: msg.balance,
      confirmedBetReferenceId: msg.betReferenceId ?? null,
      activeBetRoundReferenceId: msg.roundReferenceId ?? null,
      lastOutcome: 'none',
      pendingAction: 'none',
    });

    this.markProcessed(msg);
  }

  handleDebitResult(msg: IGameBetStateTransactionData): void {
    if (!msg.success) {
      this.patch({ pendingAction: 'none' });
      return;
    }

    if (this.isDuplicate(msg)) return;

    const payout = msg.betState?.totalPayoutAmount ?? 0;
    const cashoutMultiplier = msg.betState?.cashoutMultiplier ?? null;

    const didCashout = payout > 0 || cashoutMultiplier !== null;

    this.patch({
      balance: msg.balance,
      confirmedBetReferenceId: null,
      activeBetRoundReferenceId: null,
      pendingAction: 'none',
    });
    this.showOutcome(didCashout ? 'cashedOut' : 'crashed');
    this.markProcessed(msg);
  }

  private isDuplicate(msg: IGameBetStateTransactionData): boolean {
    const betRef = msg.betReferenceId ?? '';
    const seq = msg.sequence ?? -1;
    if (!betRef || seq < 0) return false;

    const last = this.state$.value.lastProcessedSequenceByBetRef[betRef];
    return last !== undefined && last >= seq;
  }

  private markProcessed(msg: IGameBetStateTransactionData): void {
    const betRef = msg.betReferenceId ?? '';
    const seq = msg.sequence ?? -1;
    if (!betRef || seq < 0) return;

    const map = this.state$.value.lastProcessedSequenceByBetRef;
    this.patch({
      lastProcessedSequenceByBetRef: {
        ...map,
        [betRef]: seq,
      },
    });
  }

  private patch(partial: Partial<GameUiState>): void {
    this.state$.next({ ...this.state$.value, ...partial });
  }
}
