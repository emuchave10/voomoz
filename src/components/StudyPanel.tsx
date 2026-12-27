import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { MyBetRecord } from '../types/game';
import { RTP, formatMultiplier } from '../utils/gameMath';
import { CURVE_POINTS, STAKE, SimulationResult, THRESHOLDS, simulate } from '../utils/simulation';

interface StudyPanelProps {
  open: boolean;
  onClose: () => void;
  rounds: number[];
  myBets: MyBetRecord[];
}

const FAIR = '#3987e5';
const RIGGED = '#d95926';
const TARGETS = [1.2, 1.5, 2, 3, 5];
const ROUND_OPTIONS = [100, 1000, 10000];

const int = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const signed = (n: number) => `${n < 0 ? '−' : '+'}${int(Math.abs(n))}`;
const pct = (n: number) => `${n.toFixed(n > 0 && n < 10 ? 1 : 0).replace('.', ',')}%`;
const mult = (n: number) => `${String(n).replace('.', ',')}x`;

function niceStep(span: number): number {
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5, 10].find((k) => k * mag >= raw) ?? 10) * mag;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="rounded-[16px] bg-[#1b1c1d] border border-[#2a2b2e] p-4 sm:p-5">
    <h3 className="text-[17px] font-bold text-white mb-2">{title}</h3>
    {children}
  </section>
);

const Legend: React.FC = () => (
  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#d8dce6]">
    {[
      [FAIR, 'Demo justa (este jogo)'],
      [RIGGED, 'Demo viciada (exemplo)'],
    ].map(([color, label]) => (
      <span key={label} className="inline-flex items-center gap-2">
        <span className="w-3 h-3 rounded-[3px]" style={{ background: color }} />
        {label}
      </span>
    ))}
  </div>
);

const Choice: React.FC<{
  label: string;
  options: number[];
  value: number;
  format: (n: number) => string;
  onChange: (n: number) => void;
}> = ({ label, options, value, format, onChange }) => (
  <div>
    <p className="text-[12.5px] text-[#b4b9c4] mb-1">{label}</p>
    <div className="inline-flex p-[2px] rounded-full bg-[#111214] border border-[#2a2b2e]">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => onChange(o)}
          className={`h-9 px-3 rounded-full text-[13px] font-medium cursor-pointer ${
            o === value ? 'bg-[#3a3c42] text-white' : 'text-[#b4b9c4] hover:text-white'
          }`}
        >
          {format(o)}
        </button>
      ))}
    </div>
  </div>
);

const NetChart: React.FC<{ fair: SimulationResult; rigged: SimulationResult; rounds: number }> = ({
  fair,
  rigged,
  rounds,
}) => {
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setW(Math.max(240, box.clientWidth)));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const H = 250;
  const pad = { l: 70, r: 12, t: 12, b: 30 };
  const all = [...fair.curve, ...rigged.curve];
  const step = niceStep(Math.max(1, Math.max(...all) - Math.min(...all)));
  const lo = Math.floor(Math.min(...all) / step) * step;
  const hi = Math.ceil(Math.max(...all) / step) * step;
  const x = (i: number) => pad.l + (i / CURVE_POINTS) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + ((hi - v) / (hi - lo)) * (H - pad.t - pad.b);
  const path = (c: number[]) => c.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);

  return (
    <div>
      <div
        ref={boxRef}
        className="relative touch-pan-y"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * CURVE_POINTS);
          setHover(Math.min(CURVE_POINTS, Math.max(0, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" role="img" aria-label="Resultado acumulado nas duas demos">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#6d717a' : '#2c2e33'} />
              <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="#b4b9c4">
                {v === 0 ? '0' : signed(v)}
              </text>
            </g>
          ))}
          <text x={pad.l} y={H - 8} fontSize="13" fill="#b4b9c4">0 rondas</text>
          <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize="13" fill="#b4b9c4">{int(rounds)} rondas</text>
          <path d={path(rigged.curve)} fill="none" stroke={RIGGED} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={path(fair.curve)} fill="none" stroke={FAIR} strokeWidth="2.5" strokeLinejoin="round" />
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#8a909e" />
              <circle cx={x(hover)} cy={y(rigged.curve[hover])} r="5" fill={RIGGED} stroke="#1b1c1d" strokeWidth="2" />
              <circle cx={x(hover)} cy={y(fair.curve[hover])} r="5" fill={FAIR} stroke="#1b1c1d" strokeWidth="2" />
            </g>
          )}
        </svg>
      </div>
      <p className="min-h-[20px] text-[13px] text-[#d8dce6] font-mono-num" aria-live="polite">
        {hover === null
          ? 'Passa o dedo ou o rato pelo gráfico para ver os valores.'
          : `Ronda ${int((hover / CURVE_POINTS) * rounds)}: justa ${signed(fair.curve[hover])} · viciada ${signed(rigged.curve[hover])} MZN virtuais`}
      </p>
    </div>
  );
};

const ReachChart: React.FC<{ fair: SimulationResult; rigged: SimulationResult }> = ({ fair, rigged }) => (
  <div className="space-y-3">
    {THRESHOLDS.map((t, i) => (
      <div key={t} className="grid grid-cols-[44px_1fr] gap-2 items-center">
        <span className="text-[13.5px] font-bold text-white font-mono-num">{mult(t)}</span>
        <div className="space-y-[2px]">
          {[
            { value: fair.reach[i], color: FAIR, name: 'Justa' },
            { value: rigged.reach[i], color: RIGGED, name: 'Viciada' },
          ].map((bar) => (
            <div key={bar.name} className="flex items-center gap-2 h-[16px]" title={`${bar.name}: ${pct(bar.value)} chegam a ${mult(t)}`}>
              <div
                className="h-[12px] rounded-r-[4px] shrink-0"
                style={{ width: `calc((100% - 48px) * ${bar.value / 100})`, minWidth: 2, background: bar.color }}
              />
              <span className="text-[12.5px] text-[#d8dce6] font-mono-num">{pct(bar.value)}</span>
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

export const StudyPanel: React.FC<StudyPanelProps> = ({ open, onClose, rounds, myBets }) => {
  const [target, setTarget] = useState(2);
  const [count, setCount] = useState(1000);
  const [run, setRun] = useState(0);

  const result = useMemo(
    () => (open ? { fair: simulate('fair', count, target), rigged: simulate('rigged', count, target) } : null),
    [open, count, target, run]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open || !result) return null;
  const { fair, rigged } = result;

  const staked = myBets.reduce((s, b) => s + b.betAmount, 0);
  const returned = myBets.reduce((s, b) => s + b.payout, 0);
  const stats = [
    ['Rondas nesta sessão', int(rounds.length)],
    ['Chegaram a 2x', rounds.length ? pct((rounds.filter((r) => r >= 2).length / rounds.length) * 100) : '–'],
    ['Ronda mais alta', rounds.length ? formatMultiplier(Math.max(...rounds)) : '–'],
    ['O teu retorno', staked ? pct((returned / staked) * 100) : '–'],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#0e0e0f] overflow-y-auto game-scroll" role="dialog" aria-modal="true" aria-label="Como funciona">
      <header className="sticky top-0 z-10 bg-[#1b1c1d] border-b border-[#2a2b2e]">
        <div className="max-w-[860px] mx-auto h-[54px] px-4 flex items-center justify-between">
          <h2 className="text-[18px] font-extrabold text-white">Como funciona</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de estudo"
            className="w-10 h-10 rounded-full bg-[#2a2c30] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="max-w-[860px] mx-auto p-3 sm:p-4 space-y-3 text-[14.5px] leading-relaxed text-[#d8dce6]">
        <Section title="A fórmula de cada ronda">
          <p>O ponto em que o avião parte é sorteado antes do voo, sem saber se apostaste:</p>
          <p className="my-3 rounded-[12px] bg-[#111214] px-4 py-3 text-center text-[16px] sm:text-[18px] font-bold text-white font-mono-num">
            hipótese de chegar a X = {String(RTP).replace('.', ',')} ÷ X
          </p>
          <p>
            Chegar a 2x acontece em 48,5% das rondas e chegar a 10x em 9,7%. Seja qual for o teu alvo, em média
            recebes 97 por cada 100 apostados. Os 3 que faltam são a vantagem da casa.
          </p>
        </Section>

        <Section title="A tua sessão">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[12.5px] text-[#b4b9c4]">{label}</dt>
                <dd className="text-[21px] font-bold text-white font-mono-num">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[13px] text-[#b4b9c4]">Com poucas rondas, estes valores podem ficar longe da média.</p>
        </Section>

        <Section title="Demo justa e demo viciada">
          <p>
            Numa demo viciada, o avião voa sempre alto quando a pessoa aposta. Neste exemplo, nunca parte antes de
            5x. Simulamos as duas com apostas de {STAKE} MZN virtuais. O jogo desta página usa só a versão justa.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <Choice label="Sair em" options={TARGETS} value={target} format={mult} onChange={setTarget} />
            <Choice label="Rondas" options={ROUND_OPTIONS} value={count} format={int} onChange={setCount} />
            <button
              type="button"
              onClick={() => setRun((n) => n + 1)}
              className="h-10 px-4 rounded-full bg-[#e50539] hover:bg-[#f01a4c] text-white text-[13.5px] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Simular outra vez
            </button>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-[13.5px] font-mono-num">
              <thead className="text-[#b4b9c4]">
                <tr>
                  <th className="text-left font-medium py-1.5">Resultado</th>
                  <th className="text-right font-medium py-1.5">Justa</th>
                  <th className="text-right font-medium py-1.5">Viciada</th>
                </tr>
              </thead>
              <tbody className="text-white">
                {[
                  ['Rondas ganhas', pct(fair.winRate), pct(rigged.winRate)],
                  ['Recebido por cada 100 apostados', int(fair.returnPer100), int(rigged.returnPer100)],
                  ['Resultado final (MZN virtuais)', signed(fair.net), signed(rigged.net)],
                ].map(([label, a, b]) => (
                  <tr key={label} className="border-t border-[#2a2b2e]">
                    <td className="py-2 pr-2 text-[#d8dce6]">{label}</td>
                    <td className="py-2 text-right font-bold">{a}</td>
                    <td className="py-2 pl-3 text-right font-bold">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 className="mt-6 mb-2 text-[15px] font-bold text-white">Resultado acumulado, ronda a ronda</h4>
          <Legend />
          <div className="mt-2">
            <NetChart fair={fair} rigged={rigged} rounds={count} />
          </div>

          <h4 className="mt-6 mb-2 text-[15px] font-bold text-white">Rondas que chegam a cada valor</h4>
          <Legend />
          <div className="mt-3">
            <ReachChart fair={fair} rigged={rigged} />
          </div>
        </Section>

        <Section title="Sinais de que uma demo te está a enganar">
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Ganhas quase sempre, e as rondas baixas só aparecem quando não apostas.</li>
            <li>O saldo virtual cresce até surgir um botão de “levantar”.</li>
            <li>Para levantar, pedem o teu telefone, um registo ou um depósito.</li>
            <li>Mostra jogadores e grandes prémios sem dizer que são inventados.</li>
          </ul>
          <p className="mt-3">Ganhar numa demo assim não diz nada sobre o que acontece com dinheiro real.</p>
        </Section>
      </div>
    </div>
  );
};
