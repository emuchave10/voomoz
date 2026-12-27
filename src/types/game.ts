export type GamePhase = 'WAITING' | 'FLYING' | 'CRASHED';

export type BetSlotStatus = 'IDLE' | 'QUEUED' | 'ACTIVE';

export interface BetSlotState {
  id: 1 | 2;
  amount: number;
  status: BetSlotStatus;
  /** True when the player placed a bet during FLYING/CRASHED to enter the NEXT round */
  queuedForNextRound: boolean;
  mode: 'MANUAL' | 'AUTO';
  autoBet: boolean;
  autoCashoutEnabled: boolean;
  autoCashoutTarget: number;
  lastWin?: {
    multiplier: number;
    payout: number;
  };
}

export interface RoundHistoryItem {
  id: string;
  multiplier: number;
  timestamp: number;
}

export interface LiveBetRow {
  id: string;
  username: string;
  avatarId: string;
  avatarBg: string;
  initials: string;
  betAmount: number;
  targetCashout: number | null; // null means player waits past crash (busts)
  cashedOutAt: number | null;
  payout: number | null;
  isUser?: boolean;
  slotId?: 1 | 2;
}

export interface MyBetRecord {
  id: string;
  timestamp: number;
  betAmount: number;
  cashoutMultiplier: number | null;
  payout: number;
  roundCrash: number;
  won: boolean;
}

export interface WinToast {
  id: string;
  multiplier: number;
  payout: number;
  slotId: 1 | 2;
}

export interface PreviousRound {
  crash: number;
  bets: LiveBetRow[];
}
