import React, { useMemo, useState } from 'react';
import { LiveBetRow, MyBetRecord } from '../types/game';
import { formatMultiplier, formatMzn, getMultiplierColor } from '../utils/gameMath';

interface SessionPanelProps {
  roundBets: LiveBetRow[];
  myBets: MyBetRecord[];
}

type Tab = 'RONDA' | 'HISTORICO' | 'MELHORES';

const TABS: { id: Tab; label: string }[] = [
  { id: 'RONDA', label: 'Esta ronda' },
  { id: 'HISTORICO', label: 'Histórico' },
  { id: 'MELHORES', label: 'Melhores' },
];

const Row: React.FC<{ label: string; bet: number; mult: number | null; payout: number | null }> = ({
  label,
  bet,
  mult,
  payout,
}) => (
  <div
    className={`grid grid-cols-12 items-center px-3 py-1.5 rounded-full text-[12.5px] border ${
      payout ? 'bg-[#173a0a] border-[#49941c]' : 'bg-[#0e0f12] border-[#1d1f24]'
    }`}
  >
    <span className="col-span-4 truncate text-[#d8dce6]">{label}</span>
    <span className="col-span-3 text-right font-mono-num text-white">{formatMzn(bet)}</span>
    <span
      className={`col-span-2 text-center font-mono-num font-bold ${
        mult ? getMultiplierColor(mult).text : 'text-[#6d717a]'
      }`}
    >
      {mult ? formatMultiplier(mult) : '–'}
    </span>
    <span className="col-span-3 text-right font-mono-num text-white">
      {payout === null ? '–' : formatMzn(payout)}
    </span>
  </div>
);

/** Mostra apenas as apostas reais deste utilizador nesta sessão. */
export const SessionPanel: React.FC<SessionPanelProps> = ({ roundBets, myBets }) => {
  const [tab, setTab] = useState<Tab>('RONDA');

  const summary = useMemo(() => {
    const staked = myBets.reduce((sum, b) => sum + b.betAmount, 0);
    const returned = myBets.reduce((sum, b) => sum + b.payout, 0);
    return { count: myBets.length, wins: myBets.filter((b) => b.won).length, net: returned - staked };
  }, [myBets]);

  const rows =
    tab === 'RONDA'
      ? roundBets.map((b) => (
          <Row key={b.id} label={`Aposta ${b.slotId}`} bet={b.betAmount} mult={b.cashedOutAt} payout={b.payout} />
        ))
      : (tab === 'HISTORICO'
          ? myBets
          : myBets.filter((b) => b.won).sort((a, b) => b.payout - a.payout).slice(0, 10)
        ).map((b) => (
          <Row
            key={b.id}
            label={new Date(b.timestamp).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
            bet={b.betAmount}
            mult={b.won ? b.cashoutMultiplier : b.roundCrash}
            payout={b.payout}
          />
        ));

  return (
    <aside className="game-panel flex flex-col rounded-[18px] overflow-hidden min-h-[240px] lg:h-[calc(100vh-150px)] lg:max-h-[640px]">
      <div className="p-2.5">
        <div className="grid grid-cols-3 gap-1 p-[2px] rounded-full bg-[#141516] border border-[#242527]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-1.5 rounded-full text-[13px] font-medium cursor-pointer ${
                tab === t.id ? 'bg-[#2c2d30] text-white' : 'text-[#9a9da4] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-2.5 mb-2 rounded-[14px] bg-[#141516] border border-[#232426] px-3 py-2.5 flex justify-between text-[12.5px]">
        <span className="text-[#9a9da4]">
          {summary.count} apostas · {summary.wins} ganhas
        </span>
        <span className={`font-mono-num font-bold ${summary.net < 0 ? 'text-[#ff6b7a]' : 'text-[#5fd02c]'}`}>
          {summary.net < 0 ? '−' : '+'}
          {formatMzn(Math.abs(summary.net))} demo
        </span>
      </div>

      <div className="grid grid-cols-12 px-5 py-1 text-[11.5px] font-semibold text-[#9aa0ad]">
        <span className="col-span-4">As tuas apostas</span>
        <span className="col-span-3 text-right">Aposta</span>
        <span className="col-span-2 text-center">X</span>
        <span className="col-span-3 text-right">Prémio</span>
      </div>

      <div className="flex-1 overflow-y-auto game-scroll px-2 pb-2 space-y-1 max-h-[340px] lg:max-h-none">
        {rows.length > 0 ? (
          rows
        ) : (
          <p className="px-4 py-8 text-center text-[12.5px] text-[#9aa0ad]">Ainda sem apostas para mostrar.</p>
        )}
      </div>

      <p className="px-3.5 py-2 bg-[#141517] border-t border-[#222429] text-[11.5px] text-[#9aa0ad]">
        Demo individual: não há outros jogadores nesta sala.
      </p>
    </aside>
  );
};
