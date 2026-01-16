export interface IGameState {
  currentAction: ERoundLifecycleState;
  startTime: number;
  multiplier: number | null;
}

export interface IActiveRoundState {
  roundReferenceId: string;
  roundId: number;
  gameState: IGameState;
}

export interface IBetState {
  betIndex: number;
  betAmount: number;
  totalBetAmount: number;
  totalPayoutAmount: number;
  partialCashout: boolean;
  isBetSplit: boolean;

  cashoutMultiplier: number | null;
  halfCashoutMultiplier: number | null;
  autoCashoutMultiplier: number | null;

  betReferenceId: string;
}

export interface IGameBetStateTransactionData extends IGameBetState {
  balance: number;
  freeBetState: unknown | null;
  sentAt?: number;
  betPlacedAt?: number;
}

export interface IGameBetState {
  success: boolean;
  errorCode: number | null;
  betReferenceId: string;
  roundReferenceId: string;
  gameState: IGameState;
  betState: IBetState;
  sequence?: number;
  gameRoundId?: number;
}

export interface IGameBetStateTransactionData extends IGameBetState {
  balance: number;
}

export interface IBetsAcceptedMessage {
  bet: {
    betState: IBetState;
    avatar: string;
    betReferenceId: string;
    currency: string;
    name: string;
    playerId: number;
  };
  roundReferenceId: string;
  totalBets: number;
  sentAt: number;
}

export enum ERoundLifecycleState {
  RoundCreated = 200,
  RoundRunning = 210,
  RoundFinished = 220,
  RoundRecovered = 230,
}
