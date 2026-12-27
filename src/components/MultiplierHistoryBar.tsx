import React, { useState } from 'react';
import { MoreHorizontal, X } from 'lucide-react';
import { RoundHistoryItem } from '../types/game';
import { formatMultiplier, getMultiplierColor } from '../utils/gameMath';

interface MultiplierHistoryBarProps {
  history: RoundHistoryItem[];
}

export const MultiplierHistoryBar: React.FC<MultiplierHistoryBarProps> = ({ history }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="relative z-30 h-[28px]">
      {/* Collapsed Single-Line Bar */}
      {!expanded && (
        <div className="flex items-center gap-2 h-[28px] px-1 bg-[#0e0e0f]">
          <div className="relative flex-1 min-w-0 overflow-hidden">
            <div className="flex items-center gap-3 overflow-hidden pr-7">
              {history.length === 0 && (
                <span className="text-[13px] text-[#9ea0a6]">Os resultados desta sessão aparecem aqui</span>
              )}
              {history.slice(0, 26).map((item) => {
                const colors = getMultiplierColor(item.multiplier);
                return (
                  <span
                    key={item.id}
                    className={`text-[14px] font-['Roboto',sans-serif] font-normal  whitespace-nowrap shrink-0 tracking-normal ${colors.text}`}
                  >
                    {formatMultiplier(item.multiplier)}
                  </span>
                );
              })}
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0e0e0f] via-[#0e0e0f]/80 to-transparent" />
          </div>

          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-expanded={false}
            aria-label="Abrir histórico da ronda"
            className="h-[20px] w-[30px] rounded-full bg-[#2c2d30] hover:bg-[#383a3e] text-[#9ea0a6] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Expanded "Histórico da ronda" Popover matching Screenshot_20261208-093031_0f0f1167.jpg */}
      {expanded && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setExpanded(false)}
          />
          <div className="absolute left-0 right-0 top-0 z-40 rounded-[14px] bg-[#1f2124] px-3.5 pt-2.5 pb-3.5 shadow-[0_16px_38px_rgba(0,0,0,0.92)]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[15px] font-['Roboto',sans-serif] font-normal text-[#9ea0a6]">
                Histórico da ronda
              </span>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-expanded={true}
                aria-label="Fechar histórico da ronda"
                className="h-[20px] w-[30px] rounded-full bg-[#2c2d30] hover:bg-[#383a3e] text-[#9ea0a6] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5 stroke-[2.2]" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {history.slice(0, 24).map((item) => {
                const colors = getMultiplierColor(item.multiplier);
                return (
                  <span
                    key={item.id}
                    className={`text-[14.5px] sm:text-[15px] font-['Roboto',sans-serif] font-normal text-left  whitespace-nowrap shrink-0  tracking-normal ${colors.text}`}
                  >
                    {formatMultiplier(item.multiplier)}
                  </span>
                );
              })}
            </div>
          </div>
        </>
      )}

    </div>
  );
};
