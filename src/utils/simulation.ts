import { generateCrashPoint } from './gameMath';

export type DemoKind = 'fair' | 'rigged';

/** Valor mínimo a que a demo viciada deixa o avião chegar. */
export const RIGGED_MINIMUM = 5;

/**
 * Exemplo de demo viciada, usado APENAS nos gráficos de comparação: quando a pessoa
 * aposta, o avião nunca parte antes de 5x. O jogo desta página não usa esta função.
 */
export function riggedDemoPoint(): number {
  return Math.max(RIGGED_MINIMUM, generateCrashPoint() * RIGGED_MINIMUM);
}

export const THRESHOLDS = [1.5, 2, 3, 5, 10, 50];
export const STAKE = 10;

export interface SimulationResult {
  winRate: number;
  /** Devolvido por cada 100 apostados. */
  returnPer100: number;
  net: number;
  /** Resultado acumulado, em pontos igualmente espaçados (o primeiro é 0). */
  curve: number[];
  /** Percentagem de rondas que chegam a cada valor de THRESHOLDS. */
  reach: number[];
}

export const CURVE_POINTS = 50;

export function simulate(kind: DemoKind, rounds: number, target: number): SimulationResult {
  const draw = kind === 'fair' ? () => generateCrashPoint() : riggedDemoPoint;
  const step = rounds / CURVE_POINTS;
  const reach = THRESHOLDS.map(() => 0);
  const curve = [0];
  let wins = 0;
  let net = 0;

  for (let i = 1; i <= rounds; i++) {
    const point = draw();
    const won = point >= target;
    if (won) wins += 1;
    net += won ? STAKE * (target - 1) : -STAKE;
    THRESHOLDS.forEach((t, k) => {
      if (point >= t) reach[k] += 1;
    });
    if (i % step === 0) curve.push(net);
  }

  return {
    winRate: (wins / rounds) * 100,
    returnPer100: ((net + rounds * STAKE) / (rounds * STAKE)) * 100,
    net,
    curve,
    reach: reach.map((n) => (n / rounds) * 100),
  };
}
