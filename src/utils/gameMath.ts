/**
 * Example: 1000 -> "1,000.00" or "1000.00"
 */
export function formatMzn(value: number): string {
  const fixed = Math.max(0, value).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${formattedInt}.${decPart}`;
}

/**
 * Formats multiplier cleanly as "2.45x"
 */
export function formatMultiplier(value: number): string {
  return `${value.toFixed(2)}x`;
}

/**
 */
export function getMultiplierColor(multiplier: number): {
  text: string;
  bg: string;
  border: string;
  hex: string;
} {
  if (multiplier >= 10) {
    return {
      text: 'text-[#c017b4]',
      bg: 'bg-[#c017b4]/24',
      border: 'border-[#c017b4]/60',
      hex: '#c017b4',
    };
  }
  if (multiplier >= 2) {
    return {
      text: 'text-[#913ef8]',
      bg: 'bg-[#913ef8]/24',
      border: 'border-[#913ef8]/60',
      hex: '#913ef8',
    };
  }
  return {
    text: 'text-[#34b4ff]',
    bg: 'bg-[#34b4ff]/24',
    border: 'border-[#34b4ff]/60',
    hex: '#34b4ff',
  };
}

/** Retorno teórico ao jogador: em média, 97% do apostado é devolvido. */
export const RTP = 0.97;
const MAX_MULTIPLIER = 10000;

function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

/**
 * Ponto de saída da ronda, com P(resultado >= x) = RTP / x.
 * Não recebe qualquer informação sobre as apostas: a distribuição é a mesma
 * quer o utilizador tenha apostado ou não.
 */
export function generateCrashPoint(random: () => number = secureRandom): number {
  const raw = RTP / (1 - random());
  return Math.min(MAX_MULTIPLIER, Math.max(1, Math.floor(raw * 100) / 100));
}

/**
 * Maps elapsed flight time in seconds to the current multiplier.
 */
export function multiplierAtTime(elapsedSeconds: number): number {
  if (elapsedSeconds <= 0) return 1.0;
  const tenSec = Math.log(10) / 0.095; // ~24.24s
  const val =
    elapsedSeconds <= tenSec
      ? Math.pow(Math.E, 0.095 * elapsedSeconds)
      : 10 * Math.pow(Math.E, 0.125 * (elapsedSeconds - tenSec));
  return Math.min(25000.0, Math.floor(val * 100) / 100);
}
