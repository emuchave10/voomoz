import { LiveBetRow } from '../types/game';

const AVATARS = [
  { id: 'svg-pilot', bg: '#991b1b' },
  { id: 'svg-crown', bg: '#78350f' },
  { id: 'svg-wolf', bg: '#1e3a5f' },
  { id: 'svg-eagle', bg: '#14532d' },
  { id: 'svg-diamond', bg: '#312e81' },
  { id: 'svg-sunset', bg: '#7c2d12' },
];

const BET_AMOUNTS = [10, 20, 50, 50, 100, 100, 200, 500, 1000];

export function simulatedPlayer(n: number) {
  const avatar = AVATARS[n % AVATARS.length];
  return {
    username: `Bot ${String(n).padStart(2, '0')}`,
    avatarId: avatar.id,
    avatarBg: avatar.bg,
    initials: String(n).padStart(2, '0'),
  };
}

/** Alvo escolhido antes da ronda, sem conhecer o resultado. */
function randomTarget(): number | null {
  const r = Math.random();
  if (r < 0.12) return null; // espera de mais e perde sempre
  if (r < 0.55) return Number((1.1 + Math.random() * 0.9).toFixed(2));
  if (r < 0.88) return Number((2 + Math.random() * 3).toFixed(2));
  return Number((5 + Math.random() * 15).toFixed(2));
}

/** Jogadores simulados: servem só para mostrar como funciona uma sala com várias apostas. */
export function generateSimulatedBets(round: number, count = 20): LiveBetRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `bot-${round}-${i}`,
    ...simulatedPlayer(i + 1),
    betAmount: BET_AMOUNTS[Math.floor(Math.random() * BET_AMOUNTS.length)],
    targetCashout: randomTarget(),
    cashedOutAt: null,
    payout: null,
  })).sort((a, b) => b.betAmount - a.betAmount);
}
