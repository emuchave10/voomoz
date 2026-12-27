import React, { useMemo, useState } from 'react';
import { GamePhase, LiveBetRow, MyBetRecord, PreviousRound } from '../types/game';
import { formatMultiplier, formatMzn, getMultiplierColor } from '../utils/gameMath';
import { PlayerAvatar } from './PlayerAvatar';

interface LiveBetsSidebarProps {
  liveBets: LiveBetRow[];
  previousRound: PreviousRound | null;
  myBets: MyBetRecord[];
  phase: GamePhase;
  multiplier: number;
}

type Tab = 'APOSTAS' | 'ANTERIOR' | 'MINHAS';

const TABS: { id: Tab; label: string }[] = [
  { id: 'APOSTAS', label: 'Apostas' },
  { id: 'ANTERIOR', label: 'Anterior' },
  { id: 'MINHAS', label: 'As minhas' },
];

/** Multiplicador a que a aposta saiu, dado o ponto atual do voo. */
function cashoutOf(row: LiveBetRow, reached: number): number | null {
  if (row.isUser) return row.cashedOutAt;
  return row.targetCashout !== null && row.targetCashout <= reached ? row.targetCashout : null;
}

const BetRow = React.memo<{
  name: string;
  avatar?: { id: string; initials: string; bg: string };
  bet: number;
  mult: number | null;
  won: boolean;
  settled: boolean;
  isUser?: boolean;
}>(({ name, avatar, bet, mult, won, settled, isUser }) => (
  <div
    className={`grid grid-cols-12 items-center px-2 py-1 min-h-[34px] rounded-full text-[12.5px] border ${
      won
        ? 'bg-[#173a0a] border-[#49941c]'
        : isUser
          ? 'bg-[#25272c] border-[#44474f]'
          : 'bg-[#0e0f12] border-[#1d1f24]'
    }`}
  >
    <div className="col-span-4 flex items-center gap-2 min-w-0">
      {avatar && <PlayerAvatar avatarId={avatar.id} initials={avatar.initials} bg={avatar.bg} size="sm" />}
      <span className={`truncate ${isUser ? 'text-white font-bold' : 'text-[#d8dce6] font-medium'}`}>{name}</span>
    </div>
    <span className="col-span-3 text-right font-mono-num font-semibold text-[#f3f5f9]">{formatMzn(bet)}</span>
    <span className={`col-span-2 text-center font-mono-num font-bold ${mult ? getMultiplierColor(mult).text : ''}`}>
      {mult ? formatMultiplier(mult) : ''}
    </span>
    <span className="col-span-3 text-right pr-1 font-mono-num font-semibold text-white">
      {won && mult ? formatMzn(bet * mult) : settled ? '0.00' : ''}
    </span>
  </div>
));

export const LiveBetsSidebar: React.FC<LiveBetsSidebarProps> = ({
  liveBets,
  previousRound,
  myBets,
  phase,
  multiplier,
}) => {
  const [tab, setTab] = useState<Tab>('APOSTAS');

  const sorted = useMemo(
    () => [...liveBets].sort((a, b) => Number(!!b.isUser) - Number(!!a.isUser) || b.betAmount - a.betAmount),
    [liveBets]
  );
  const reached = phase === 'WAITING' ? 1 : multiplier;
  const stillIn = sorted.filter((r) => cashoutOf(r, reached) === null).length;
  const paid = sorted.reduce((sum, r) => sum + r.betAmount * (cashoutOf(r, reached) ?? 0), 0);

  const net = myBets.reduce((sum, b) => sum + b.payout - b.betAmount, 0);

  const renderRound = (rows: LiveBetRow[], point: number, settled: boolean) =>
    rows.map((row) => {
      const mult = cashoutOf(row, point);
      return (
        <BetRow
          key={row.id}
          name={row.isUser ? `Tu · ${row.slotId}` : row.username}
          avatar={{ id: row.avatarId, initials: row.initials, bg: row.avatarBg }}
          bet={row.betAmount}
          mult={mult}
          won={mult !== null}
          settled={settled}
          isUser={row.isUser}
        />
      );
    });

  return (
    <aside className="game-panel flex flex-col rounded-[18px] overflow-hidden h-[460px] lg:h-[calc(100vh-110px)] lg:min-h-[520px] lg:max-h-[680px]">
      <div className="px-2.5 pt-2.5 pb-1.5">
        <div className="grid grid-cols-3 gap-1 p-[2px] rounded-full bg-[#141516] border border-[#242527]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`py-1.5 px-2 rounded-full text-[13px] font-medium cursor-pointer ${
                tab === t.id ? 'bg-[#2c2d30] text-white' : 'text-[#9a9da4] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-2.5 mt-1 mb-2 rounded-[14px] bg-[#141516] border border-[#232426] px-3 py-2.5 min-h-[72px] flex flex-col justify-center">
        {tab === 'APOSTAS' && (
          <>
            <div className="flex items-end justify-between gap-2">
              <span className="font-mono-num text-[15px] font-bold text-white">
                {stillIn}/{sorted.length}
              </span>
              <span className="font-mono-num text-[18px] font-bold text-white">{formatMzn(paid)}</span>
            </div>
            <div className="flex justify-between text-[12px] text-[#9a9da4]">
              <span>Apostas em jogo</span>
              <span>Prémios virtuais</span>
            </div>
            <div className="mt-1.5 h-[4.5px] rounded-full bg-[#242528] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#52b814]"
                style={{ width: `${sorted.length ? (stillIn / sorted.length) * 100 : 0}%` }}
              />
            </div>
          </>
        )}
        {tab === 'ANTERIOR' && (
          <div className="text-center">
            <p className="text-[12px] text-[#9a9da4]">Resultado da ronda anterior</p>
            <p
              className={`mt-1 font-mono-num text-[24px] font-extrabold leading-none ${
                previousRound ? getMultiplierColor(previousRound.crash).text : 'text-[#9a9da4]'
              }`}
            >
              {previousRound ? formatMultiplier(previousRound.crash) : '–'}
            </p>
          </div>
        )}
        {tab === 'MINHAS' && (
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#9a9da4]">
              {myBets.length} apostas · {myBets.filter((b) => b.won).length} ganhas
            </span>
            <span className={`font-mono-num font-bold ${net < 0 ? 'text-[#ff6b7a]' : 'text-[#5fd02c]'}`}>
              {net < 0 ? '−' : '+'}
              {formatMzn(Math.abs(net))}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-12 px-4 py-1 text-[11.5px] font-semibold text-[#9aa0ad]">
        <span className="col-span-4">{tab === 'MINHAS' ? 'Hora' : 'Jogador'}</span>
        <span className="col-span-3 text-right">Aposta</span>
        <span className="col-span-2 text-center">X</span>
        <span className="col-span-3 text-right">Prémio</span>
      </div>

      <div className="flex-1 overflow-y-auto game-scroll px-2 pb-2 space-y-1">
        {tab === 'APOSTAS' && renderRound(sorted, reached, phase === 'CRASHED')}
        {tab === 'ANTERIOR' && previousRound && renderRound(previousRound.bets, previousRound.crash, true)}
        {tab === 'MINHAS' &&
          myBets.map((b) => (
            <BetRow
              key={b.id}
              name={new Date(b.timestamp).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
              bet={b.betAmount}
              mult={b.won ? b.cashoutMultiplier : null}
              won={b.won}
              settled
            />
          ))}
        {((tab === 'ANTERIOR' && !previousRound) || (tab === 'MINHAS' && myBets.length === 0)) && (
          <p className="px-4 py-8 text-center text-[12.5px] text-[#9aa0ad]">
            {tab === 'MINHAS' ? 'Ainda não fizeste apostas.' : 'Espera pelo fim da primeira ronda.'}
          </p>
        )}
      </div>

      <p className="px-3.5 py-2 bg-[#141517] border-t border-[#222429] text-[11.5px] text-[#b4b9c4]">
        Jogadores simulados: os “Bot” não são pessoas reais.
      </p>
    </aside>
  );
};
