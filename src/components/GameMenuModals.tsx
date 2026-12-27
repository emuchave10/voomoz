import React, { useState } from 'react';
import { X } from 'lucide-react';
import { MyBetRecord } from '../types/game';
import { formatMultiplier, formatMzn, getMultiplierColor } from '../utils/gameMath';
import { AVATAR_CATALOG, AvatarOption, PlayerAvatar } from './PlayerAvatar';

export type ActiveMenuModal =
  | null
  | 'AVATAR'
  | 'MY_HISTORY'
  | 'LIMITS'
  | 'HOW_TO_PLAY'
  | 'RULES';

export const USER_AVATAR_OPTIONS = AVATAR_CATALOG;

interface UserHistoryRow {
  id: string;
  timeStr: string;
  dateStr: string;
  isFreeBet: boolean;
  betAmount: number;
  multiplier: number;
  payout: number | null;
}

interface GameMenuModalsProps {
  activeModal: ActiveMenuModal;
  onClose: () => void;
  onOpenModal?: (modal: ActiveMenuModal) => void;
  myBets: MyBetRecord[];
  userAvatar: AvatarOption;
  onSelectAvatar: (avatar: AvatarOption) => void;
}

/** Standard Official Game Dark Modal Frame with #2c2d30 Header Bar */
const DarkModalFrame: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 select-none"
    onClick={onClose}
  >
    <div
      className="w-full max-w-[392px] rounded-[10px] bg-[#1b1c1d] border border-[#2c2d30] shadow-[0_24px_64px_rgba(0,0,0,0.92)] overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-4 py-2.5 bg-[#2c2d30] flex items-center justify-between gap-2">
        <h2 className="font-['Roboto',sans-serif] text-[15.5px] font-normal text-white uppercase tracking-normal">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="text-[#8e9096] hover:text-white transition-colors cursor-pointer p-0.5"
        >
          <X className="w-5 h-5 stroke-[2.8]" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

/** Stacked Banknotes SVG Icon inside Red Circle for COMO JOGAR? (01 & 03) */
const HowToPlayCashStackIcon: React.FC<{ tall?: boolean }> = ({ tall = false }) => (
  <svg viewBox="0 0 36 36" fill="none" className="w-[30px] h-[30px]" aria-hidden="true">
    <path
      d="M6 15L18 8L30 15L18 22L6 15Z"
      stroke="#ffffff"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path
      d="M12.5 11.2L23.5 17.8"
      stroke="#ffffff"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M6 18.8L18 25.8L30 18.8"
      stroke="#ffffff"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {tall && (
      <path
        d="M6 22.6L18 29.6L30 22.6"
        stroke="#ffffff"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </svg>
);

/** Spinning 2-Blade Propeller SVG Icon inside Red Circle for COMO JOGAR? (02) */
const HowToPlayPropellerIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" fill="none" className="w-[30px] h-[30px]" aria-hidden="true">
    <circle cx="18" cy="18" r="2.6" stroke="#ffffff" strokeWidth="1.6" />
    <path
      d="M19.8 16.2C23.5 12.2 27.5 9.2 28.6 10.3C29.7 11.4 26.7 15.4 22.7 19.1"
      stroke="#ffffff"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M16.2 19.8C12.5 23.8 8.5 26.8 7.4 25.7C6.3 24.6 9.3 20.6 13.3 16.9"
      stroke="#ffffff"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M10 11.5C13.5 8.2 18.8 7.4 23.2 9.4"
      stroke="#ffffff"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M26 24.5C22.5 27.8 17.2 28.6 12.8 26.6"
      stroke="#ffffff"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

export const GameMenuModals: React.FC<GameMenuModalsProps> = ({
  activeModal,
  onClose,
  onOpenModal,
  myBets,
  userAvatar,
  onSelectAvatar,
}) => {
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(10);

  if (!activeModal) return null;

  if (activeModal === 'HOW_TO_PLAY') {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 select-none"
        onClick={onClose}
      >
        <div
          className="w-full max-w-[392px] rounded-[12px] bg-[#e59407] shadow-[0_24px_64px_rgba(0,0,0,0.92)] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-4 py-2.5 border-b border-[#6e3f00]/35 flex items-center justify-between">
            <h2 className="font-['Roboto',sans-serif] text-[16px] font-normal text-[#593100] uppercase">
              COMO JOGAR?
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="text-[#593100] hover:opacity-75 transition-opacity cursor-pointer p-0.5"
            >
              <X className="w-5 h-5 stroke-[2.8]" />
            </button>
          </div>

          {/* 3 Numbered Steps with Crimson Circular Icons */}
          <div className="px-5 py-5 space-y-5 bg-[#e8980a]">
            <div className="flex items-center gap-3.5">
              <span className="font-['Roboto',sans-serif] text-[22px] font-bold text-[#492800] w-7 shrink-0">
                01
              </span>
              <div className="w-[46px] h-[46px] rounded-full bg-[#e4042c] flex items-center justify-center shrink-0">
                <HowToPlayCashStackIcon />
              </div>
              <p className="font-['Roboto',sans-serif] text-[15px] font-normal text-[#492800] leading-[1.34]">
                Faça uma aposta, ou duas ao mesmo tempo e espere que a rodada comece.
              </p>
            </div>

            <div className="flex items-center gap-3.5">
              <span className="font-['Roboto',sans-serif] text-[22px] font-bold text-[#492800] w-7 shrink-0">
                02
              </span>
              <div className="w-[46px] h-[46px] rounded-full bg-[#e4042c] flex items-center justify-center shrink-0">
                <HowToPlayPropellerIcon />
              </div>
              <p className="font-['Roboto',sans-serif] text-[15px] font-normal text-[#492800] leading-[1.34]">
                Esteja atento ao avião da sorte. O seu ganho é a aposta multiplicada pelo coeficiente do avião da sorte.
              </p>
            </div>

            <div className="flex items-center gap-3.5">
              <span className="font-['Roboto',sans-serif] text-[22px] font-bold text-[#492800] w-7 shrink-0">
                03
              </span>
              <div className="w-[46px] h-[46px] rounded-full bg-[#e4042c] flex items-center justify-center shrink-0">
                <HowToPlayCashStackIcon tall />
              </div>
              <p className="font-['Roboto',sans-serif] text-[15px] font-normal text-[#492800] leading-[1.34]">
                Faça cashout antes que o avião saia e o prémio demo é seu. Se esperar demais, perde a aposta.
              </p>
            </div>
          </div>

          {/* Bottom Bar: "regras detalhadas" */}
          <button
            type="button"
            onClick={() => {
              if (onOpenModal) {
                onOpenModal('RULES');
              } else {
                onClose();
              }
            }}
            className="w-full py-3 bg-[#d48600] hover:bg-[#c67c00] text-center font-['Roboto',sans-serif] text-[15px] font-normal text-[#492800] transition-colors cursor-pointer"
          >
            regras detalhadas
          </button>
        </div>
      </div>
    );
  }

  if (activeModal === 'MY_HISTORY') {
    const liveUserRows: UserHistoryRow[] = myBets.map((bet) => {
      const d = new Date(bet.timestamp);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const yr = String(d.getFullYear()).slice(-2);
      return {
        id: bet.id,
        timeStr: `${hh}:${mm}`,
        dateStr: `${day}-${month}-${yr}`,
        isFreeBet: false,
        betAmount: bet.betAmount,
        multiplier: bet.won && bet.cashoutMultiplier ? bet.cashoutMultiplier : bet.roundCrash,
        payout: bet.won ? bet.payout : null,
      };
    });

    const displayedRows = liveUserRows.slice(0, visibleHistoryCount);

    return (
      <DarkModalFrame title="MEU HISTÓRICO DE APOSTAS" onClose={onClose}>
        <div className="px-2.5 pt-2.5 pb-3.5 max-h-[76vh] overflow-y-auto game-scroll">
          {/* Column Header */}
          <div className="px-2 pb-1.5 grid grid-cols-[74px_92px_68px_1fr] items-center text-[12px] font-['Roboto',sans-serif] text-[#8e9096]">
            <span>Data</span>
            <span>Aposta MZN</span>
            <span>X</span>
            <span className="text-right pr-2">Prémio demo</span>
          </div>

          {/* History Rows (Empty if the user has never placed a bet) */}
          {displayedRows.length > 0 && (
            <>
              <div className="space-y-1">
                {displayedRows.map((row) => {
                  const multColors = getMultiplierColor(row.multiplier);
                  return (
                    <div
                      key={row.id}
                      className="min-h-[40px] px-2.5 py-1 rounded-[8px] bg-[#121314] grid grid-cols-[74px_92px_68px_1fr] items-center"
                    >
                      {/* Data: stacked time + date */}
                      <div className="flex flex-col leading-[1.15] text-[12.5px] font-['Roboto',sans-serif] text-[#cfd1d6]">
                        <span>{row.timeStr}</span>
                        <span>{row.dateStr}</span>
                      </div>

                      {/* Aposta MZN or FREE BET */}
                      <div>
                        {row.isFreeBet ? (
                          <span className="inline-flex items-center justify-center px-2.5 py-[1px] rounded-full border border-[#8a6d1b] text-[#9e7d1e] text-[10.5px] font-['Roboto',sans-serif] tracking-wide uppercase">
                            FREE BET
                          </span>
                        ) : (
                          <span className="text-[14px] font-['Roboto',sans-serif] text-[#9ea0a6] pl-2">
                            {formatMzn(row.betAmount)}
                          </span>
                        )}
                      </div>

                      {/* Multiplier X in dark pill */}
                      <div>
                        <span
                          className={`inline-flex items-center justify-center px-2.5 py-[2px] rounded-full bg-[#090a0b] text-[13px] font-['Roboto',sans-serif] font-bold ${multColors.text}`}
                        >
                          {formatMultiplier(row.multiplier)}
                        </span>
                      </div>

                      {/* Retirar MZN */}
                      <div className="text-[13.5px] font-['Roboto',sans-serif] text-white text-right pr-2">
                        {row.payout !== null ? formatMzn(row.payout) : ''}
                      </div>

                    </div>
                  );
                })}
              </div>

              {liveUserRows.length > visibleHistoryCount && (
                <div className="pt-3.5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleHistoryCount((c) => c + 5)}
                    className="px-7 py-2 rounded-full bg-[#26282b] hover:bg-[#303236] border border-[#383a40] text-[#8e9096] hover:text-white text-[13.5px] font-['Roboto',sans-serif] transition-colors cursor-pointer"
                  >
                    Carregar mais
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </DarkModalFrame>
    );
  }

  if (activeModal === 'LIMITS') {
    return (
      <DarkModalFrame title="LIMITES DE JOGO" onClose={onClose}>
        <div className="p-4">
          <div className="rounded-[10px] border border-[#2c2d30] bg-[#171819] divide-y divide-[#2c2d30]">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-['Roboto',sans-serif] text-[15px] text-white font-normal">
                Aposta mínima MZN:
              </span>
              <span className="px-3.5 py-0.5 rounded-full bg-[#1e3a12] border border-[#428825] font-['Roboto',sans-serif] text-[14.5px] text-white font-normal shrink-0">
                1.00
              </span>
            </div>

            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-['Roboto',sans-serif] text-[15px] text-white font-normal">
                Aposta máxima MZN:
              </span>
              <span className="px-3.5 py-0.5 rounded-full bg-[#1e3a12] border border-[#428825] font-['Roboto',sans-serif] text-[14.5px] text-white font-normal shrink-0">
                25,000.00
              </span>
            </div>
          </div>
        </div>
      </DarkModalFrame>
    );
  }

  if (activeModal === 'RULES') {
    return (
      <DarkModalFrame title="REGRAS DE JOGO" onClose={onClose}>
        <div className="p-4 max-h-[76vh] overflow-y-auto game-scroll space-y-4 font-['Roboto',sans-serif] text-[14px] text-[#cfd1d6] leading-[1.45]">
          <p>
            O VooMoz é um simulador gratuito com saldo virtual. O multiplicador sobe a partir de 1.00x e o
            avião sai num ponto aleatório.
          </p>
          <p>
            A probabilidade de o avião chegar a um multiplicador X é de cerca de 97% ÷ X: perto de 48% para
            2x, 19% para 5x e 9,7% para 10x. É igual quer aposte quer não, e cada ronda é independente das
            anteriores.
          </p>
          <p>
            O retorno teórico é de 97%, ou seja, em média perde 3% de tudo o que aposta. Não existe
            estratégia ou sinal que elimine esta desvantagem. As casas com dinheiro real podem ter regras e
            probabilidades diferentes.
          </p>

          <h3 className="text-[16px] text-white uppercase pt-1 font-normal">
            COMO JOGAR
          </h3>

          <p className="text-[15px] text-white pl-2">
            Em três passos:
          </p>

          {/* Step 01 with Embedded Miniature Bet Panel matching Screenshot 6 */}
          <div className="space-y-2.5 pt-1">
            <div className="text-[22px] font-bold text-white pl-1">01</div>
            <div className="rounded-[12px] border border-[#2c2d30] bg-[#161718] p-3">
              <div className="flex justify-center mb-2">
                <div className="w-[190px] h-[22px] grid grid-cols-2 items-center rounded-full bg-[#111213] border border-[#242527] text-[11.5px]">
                  <span className="text-center text-[#9ea0a6]">Aposta</span>
                  <span className="text-center text-[#9ea0a6]">Automático</span>
                </div>
              </div>
              <div className="grid grid-cols-[125px_1fr] gap-2 items-stretch">
                <div className="flex flex-col justify-between h-[74px]">
                  <div className="h-[30px] rounded-full bg-[#090a0b] border border-[#242628] px-1.5 flex items-center justify-between">
                    <span className="w-5 h-5 rounded-full bg-[#2c2d30] text-[#9ea0a6] flex items-center justify-center text-xs">−</span>
                    <span className="text-white font-bold text-[14px]">1</span>
                    <span className="w-5 h-5 rounded-full bg-[#2c2d30] text-[#9ea0a6] flex items-center justify-center text-xs">+</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[12px] text-[#8c8e94]">
                    <span className="h-[18px] rounded-full bg-[#121314] flex items-center justify-center">32</span>
                    <span className="h-[18px] rounded-full bg-[#121314] flex items-center justify-center">80</span>
                    <span className="h-[18px] rounded-full bg-[#121314] flex items-center justify-center">160</span>
                    <span className="h-[18px] rounded-full bg-[#121314] flex items-center justify-center">800</span>
                  </div>
                </div>
                <div className="btn-game-bet h-[74px] rounded-[14px] flex flex-col items-center justify-center text-white">
                  <span className="text-[18px] leading-[1.12]">Aposta</span>
                  <span className="text-[18px] leading-[1.12]">10.00 <span className="text-[15px]">MZN</span></span>
                </div>
              </div>
            </div>
            <p className="text-[13.5px] text-[#9ea0a6]">
              Aposte antes da descolagem.
            </p>
          </div>

          {/* Step 02 */}
          <div className="space-y-2.5 pt-2">
            <div className="text-[22px] font-bold text-white pl-1">02</div>
            <div className="rounded-[12px] border border-[#2c2d30] bg-[#0e0f10] p-4 flex flex-col items-center justify-center">
              <span className="text-[32px] font-bold text-white">2.25x</span>
            </div>
            <p className="text-[13.5px] text-[#9ea0a6]">
              Olhe enquanto o seu Avião da Sorte descola e os seus ganhos aumentam.
            </p>
          </div>

          {/* Step 03 */}
          <div className="space-y-2.5 pt-2">
            <div className="text-[22px] font-bold text-white pl-1">03</div>
            <div className="rounded-[12px] border border-[#2c2d30] bg-[#161718] p-3 flex justify-center">
              <div className="btn-game-cashout w-[190px] h-[74px] rounded-[14px] flex flex-col items-center justify-center text-white">
                <span className="text-[18px] leading-[1.12]">Cashout</span>
                <span className="text-[18px] leading-[1.12]">22.50 <span className="text-[15px]">MZN</span></span>
              </div>
            </div>
            <p className="text-[13.5px] text-[#9ea0a6]">
              Faça cashout antes que o avião saia. Caso contrário, perde a aposta.
            </p>
          </div>
        </div>
      </DarkModalFrame>
    );
  }

  // 7. MUDAR AVATAR
    return (
      <DarkModalFrame title="MUDAR AVATAR" onClose={onClose}>
        <div className="p-4 max-h-[70vh] overflow-y-auto game-scroll">
          <div className="grid grid-cols-4 gap-3">
            {USER_AVATAR_OPTIONS.map((av) => {
              const selected = av.id === userAvatar.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => {
                    onSelectAvatar(av);
                    onClose();
                  }}
                  className={`p-2 rounded-xl flex flex-col items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#26282b] border-[#39b512] ring-1 ring-[#39b512]'
                      : 'bg-[#121314] border-[#26272a] hover:border-[#3c3f45]'
                  }`}
                >
                  <PlayerAvatar avatarId={av.id} initials={av.initials} bg={av.bg} size="xl" />
                </button>
              );
            })}
          </div>
        </div>
      </DarkModalFrame>
    );
};
