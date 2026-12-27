import React from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { BetSlotState, GamePhase } from '../types/game';
import { formatMzn } from '../utils/gameMath';

interface BetControlPanelProps {
  slot: BetSlotState;
  phase: GamePhase;
  multiplier: number;
  balance: number;
  onChangeAmount: (slotId: 1 | 2, amount: number) => void;
  onSetMode: (slotId: 1 | 2, mode: 'MANUAL' | 'AUTO') => void;
  onToggleAutoBet: (slotId: 1 | 2) => void;
  onToggleAutoCashout: (slotId: 1 | 2) => void;
  onChangeAutoCashoutTarget: (slotId: 1 | 2, target: number) => void;
  onPlaceOrCancelBet: (slotId: 1 | 2) => void;
  onCashout: (slotId: 1 | 2) => void;
  panelToggleMode?: 'HIDE_SECOND' | 'SHOW_SECOND';
  onToggleSecondPanel?: () => void;
}

const QUICK_AMOUNTS = [32, 80, 160, 800];
const MIN_BET = 1;
const MAX_BET = 25000;

export const BetControlPanel: React.FC<BetControlPanelProps> = ({
  slot,
  phase,
  multiplier,
  balance,
  onChangeAmount,
  onSetMode,
  onToggleAutoBet,
  onToggleAutoCashout,
  onChangeAutoCashoutTarget,
  onPlaceOrCancelBet,
  onCashout,
  panelToggleMode,
  onToggleSecondPanel,
}) => {
  const [editingAmount, setEditingAmount] = React.useState(false);
  const [amountDraft, setAmountDraft] = React.useState(slot.amount.toFixed(2));
  const [editingTarget, setEditingTarget] = React.useState(false);
  const [targetDraft, setTargetDraft] = React.useState(slot.autoCashoutTarget.toFixed(2));
  const [lastPreset, setLastPreset] = React.useState<number | null>(null);

  const isLocked = slot.status !== 'IDLE';
  const livePayout = slot.amount * multiplier;
  const insufficientBalance = slot.status === 'IDLE' && slot.amount > balance;

  const adjustAmount = (delta: number) => {
    if (isLocked) return;
    setLastPreset(null);
    const next = Math.min(MAX_BET, Math.max(MIN_BET, Number((slot.amount + delta).toFixed(2))));
    onChangeAmount(slot.id, next);
  };

  const handlePresetClick = (preset: number) => {
    if (isLocked) return;
    if (lastPreset === preset || slot.amount === preset) {
      const next = Math.min(MAX_BET, Number((slot.amount + preset).toFixed(2)));
      onChangeAmount(slot.id, next);
      setLastPreset(preset);
    } else {
      onChangeAmount(slot.id, Math.min(MAX_BET, preset));
      setLastPreset(preset);
    }
  };

  const handleManualInput = (raw: string) => {
    if (isLocked) return;
    setLastPreset(null);
    const cleaned = raw.replace(',', '.').replace(/[^0-9.]/g, '');
    setAmountDraft(cleaned);
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed)) {
      onChangeAmount(slot.id, Math.min(MAX_BET, Math.max(0, parsed)));
    }
  };

  const handleBlurAmount = () => {
    setEditingAmount(false);
    const clamped = Math.min(MAX_BET, Math.max(MIN_BET, slot.amount || MIN_BET));
    onChangeAmount(slot.id, clamped);
    setAmountDraft(clamped.toFixed(2));
  };

  const handleAutoTargetInput = (raw: string) => {
    const cleaned = raw.replace(',', '.').replace(/[^0-9.]/g, '');
    setTargetDraft(cleaned);
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed)) {
      onChangeAutoCashoutTarget(slot.id, Math.min(1000, Math.max(1.01, parsed)));
    }
  };

  const handleBlurTarget = () => {
    setEditingTarget(false);
    const clamped = Math.min(1000, Math.max(1.01, slot.autoCashoutTarget || 1.1));
    onChangeAutoCashoutTarget(slot.id, clamped);
    setTargetDraft(clamped.toFixed(2));
  };

  return (
    <div className="bg-[#1b1c1d] rounded-[14px] px-2.5 pt-1.5 pb-2.5 flex flex-col gap-2 relative select-none">
      {/* Top Row: Segmented Switcher (Aposta | Automático) + Optional [-] / [+] Panel Toggle */}
      <div className="relative flex items-center justify-center h-[26px]">
        <div className="w-[224px] h-[24px] grid grid-cols-2 items-center p-[1px] rounded-full bg-[#141516] border border-[#242527]">
          <button
            type="button"
            onClick={() => onSetMode(slot.id, 'MANUAL')}
            className={`h-full rounded-full text-[12.5px] font-['Roboto',sans-serif] font-normal flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
              slot.mode === 'MANUAL'
                ? 'bg-[#2c2d30] text-white'
                : 'text-[#8c8f96] hover:text-white'
            }`}
          >
            Aposta
          </button>
          <button
            type="button"
            onClick={() => onSetMode(slot.id, 'AUTO')}
            className={`h-full rounded-full text-[12.5px] font-['Roboto',sans-serif] font-normal flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
              slot.mode === 'AUTO'
                ? 'bg-[#2c2d30] text-white'
                : 'text-[#8c8f96] hover:text-white'
            }`}
          >
            Automático
          </button>
        </div>

        {panelToggleMode && onToggleSecondPanel && (
          <button
            type="button"
            onClick={onToggleSecondPanel}
            aria-label={
              panelToggleMode === 'HIDE_SECOND'
                ? 'Ocultar segundo painel de aposta'
                : 'Mostrar segundo painel de aposta'
            }
            className="absolute right-0 top-1/2 -translate-y-1/2 w-[26px] h-[26px] rounded-full border border-[#3a3b40] bg-[#242528] hover:bg-[#2e3137] flex items-center justify-center text-[#8f949e] hover:text-white transition-colors cursor-pointer"
          >
            {panelToggleMode === 'HIDE_SECOND' ? (
              <span className="w-[14px] h-[10px] rounded-[2px] border border-current flex items-center justify-center">
                <span className="w-[6px] h-[1.5px] bg-current block" />
              </span>
            ) : (
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
            )}
          </button>
        )}
      </div>

      {/* Main Controls Grid matching Screenshot_20261208-093251_ed438921.jpg exact compact dimensions */}
      <div className="grid grid-cols-[136px_1fr] sm:grid-cols-[144px_1fr] gap-2 items-stretch">
        {/* Left Column: Stepper (34px) + 2x2 Presets (20px each) = 82px total height */}
        <div className="flex flex-col justify-between h-[82px] min-w-0">
          {/* Pill Stepper with Circular (-) and (+) Buttons */}
          <div
            className={`flex items-center justify-between rounded-full bg-[#090a0b] border border-[#242628] px-1.5 h-[34px] ${
              isLocked ? 'opacity-50' : ''
            }`}
          >
            <button
              type="button"
              disabled={isLocked || slot.amount <= MIN_BET}
              onClick={() => adjustAmount(slot.amount > 100 ? -50 : slot.amount > 10 ? -5 : -1)}
              aria-label="Diminuir aposta"
              className="w-[22px] h-[22px] rounded-full bg-[#2c2d30] hover:bg-[#37393d] flex items-center justify-center text-[#9ea0a6] hover:text-white disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>

            <input
              type="text"
              inputMode="decimal"
              disabled={isLocked}
              value={editingAmount ? amountDraft : slot.amount.toFixed(2)}
              onFocus={() => {
                setAmountDraft(String(slot.amount));
                setEditingAmount(true);
              }}
              onChange={(e) => handleManualInput(e.target.value)}
              onBlur={handleBlurAmount}
              aria-label={`Valor da aposta ${slot.id} em MZN`}
              className={`w-full bg-transparent text-center font-['Roboto',sans-serif] font-bold text-[16px] tracking-tight focus:outline-none min-w-0 ${
                isLocked ? 'text-[#9a9ea6]' : 'text-white'
              }`}
            />

            <button
              type="button"
              disabled={isLocked || slot.amount >= MAX_BET}
              onClick={() => adjustAmount(slot.amount >= 100 ? 50 : slot.amount >= 10 ? 5 : 1)}
              aria-label="Aumentar aposta"
              className="w-[22px] h-[22px] rounded-full bg-[#2c2d30] hover:bg-[#37393d] flex items-center justify-center text-[#9ea0a6] hover:text-white disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          </div>

          {/* 4 Quick MZN Bet Pills: 32, 80, 160, 800 */}
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-1">
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isLocked}
                onClick={() => handlePresetClick(preset)}
                className={`h-[20px] rounded-full text-[13.5px] font-['Roboto',sans-serif] font-normal flex items-center justify-center leading-none transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                  lastPreset === preset && !isLocked
                    ? 'bg-[#25272c] text-white'
                    : 'bg-[#141516] text-[#8c8e94] hover:text-white hover:bg-[#1e2022]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Right Action Button: Exact 82px height aligned flush with Left Column */}
        <div className="flex min-w-0 h-[82px]">
          {slot.status === 'ACTIVE' && phase === 'FLYING' ? (
            <button
              type="button"
              onClick={() => onCashout(slot.id)}
              aria-label={`Cashout ${formatMzn(livePayout)} MZN`}
              className="btn-game-cashout w-full h-full rounded-[18px] px-3 flex flex-col items-center justify-center text-white active:translate-y-[1px] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c17d]"
            >
              <span className="font-game-btn text-[20px] font-normal leading-[1.12] tracking-normal text-white">
                Cashout
              </span>
              <span className="font-game-btn leading-[1.12] mt-0.5 whitespace-nowrap text-white tabular-nums">
                <span className="text-[21px] font-normal">
                  {formatMzn(livePayout)}
                </span>{' '}
                <span className="text-[17.5px] font-normal">
                  MZN
                </span>
              </span>
            </button>
          ) : slot.status === 'QUEUED' ? (
            <div className="w-full h-full flex flex-col items-center justify-center">
              {slot.queuedForNextRound && (
                <span className="text-[11px] font-normal text-[#8e929b] leading-none mb-1 whitespace-nowrap">
                  À espera da próxima ronda
                </span>
              )}
              <button
                type="button"
                onClick={() => onPlaceOrCancelBet(slot.id)}
                aria-label="Cancelar aposta"
                className={`btn-game-cancel w-full ${
                  slot.queuedForNextRound ? 'h-[66px]' : 'h-full'
                } rounded-[18px] px-3 flex items-center justify-center text-white active:translate-y-[1px] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f27e96]`}
              >
                <span className="font-game-btn text-[20px] font-normal leading-none tracking-normal text-white">
                  Cancelar
                </span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={insufficientBalance || slot.amount < MIN_BET}
              onClick={() => onPlaceOrCancelBet(slot.id)}
              aria-label={`Aposta ${formatMzn(slot.amount)} MZN`}
              className="btn-game-bet w-full h-full rounded-[18px] px-3 flex flex-col items-center justify-center text-white active:translate-y-[1px] transition-transform cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8ea96]"
            >
              <span className="font-game-btn text-[20px] font-normal leading-[1.12] tracking-normal text-white">
                Aposta
              </span>
              <span className="font-game-btn leading-[1.12] mt-0.5 whitespace-nowrap text-white tabular-nums">
                <span className="text-[21px] font-normal">
                  {formatMzn(slot.amount)}
                </span>{' '}
                <span className="text-[17.5px] font-normal">
                  MZN
                </span>
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Automático Single-Row Bar */}
      {slot.mode === 'AUTO' && (
        <div className="pt-1.5 border-t border-[#141516] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 select-none">
            <span className="text-[11.5px] leading-[1.15] text-[#9ea0a6] font-normal">
              Aposta automática
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={slot.autoBet}
              aria-label="Ativar aposta automática"
              onClick={() => onToggleAutoBet(slot.id)}
              className={`relative w-[36px] h-[18px] rounded-full transition-colors cursor-pointer shrink-0 border flex items-center ${
                slot.autoBet
                  ? 'bg-[#28a809]/40 border-[#4cd828]'
                  : 'bg-[#0e0f10] border-[#2c2d30]'
              }`}
            >
              <span
                className={`block w-[14px] h-[14px] rounded-full transition-transform ${
                  slot.autoBet
                    ? 'translate-x-[18px] bg-white'
                    : 'translate-x-[2px] bg-[#7c7f87]'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 select-none">
              <span className="text-[11.5px] leading-[1.15] text-[#9ea0a6] font-normal text-right">
                Auto Cash Out
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={slot.autoCashoutEnabled}
                aria-label="Ativar cashout automático"
                onClick={() => onToggleAutoCashout(slot.id)}
                className={`relative w-[36px] h-[18px] rounded-full transition-colors cursor-pointer shrink-0 border flex items-center ${
                  slot.autoCashoutEnabled
                    ? 'bg-[#28a809]/40 border-[#4cd828]'
                    : 'bg-[#0e0f10] border-[#2c2d30]'
                }`}
              >
                <span
                  className={`block w-[14px] h-[14px] rounded-full transition-transform ${
                    slot.autoCashoutEnabled
                      ? 'translate-x-[18px] bg-white'
                      : 'translate-x-[2px] bg-[#7c7f87]'
                  }`}
                />
              </button>
            </div>

            <div
              className={`flex items-center justify-between rounded-full bg-[#090a0b] border border-[#242628] px-2.5 h-[26px] w-[72px] shrink-0 transition-opacity ${
                slot.autoCashoutEnabled ? 'opacity-100' : 'opacity-55'
              }`}
            >
              <input
                type="text"
                inputMode="decimal"
                disabled={!slot.autoCashoutEnabled}
                value={editingTarget ? targetDraft : slot.autoCashoutTarget.toFixed(2)}
                onFocus={() => {
                  setTargetDraft(String(slot.autoCashoutTarget));
                  setEditingTarget(true);
                }}
                onChange={(e) => handleAutoTargetInput(e.target.value)}
                onBlur={handleBlurTarget}
                aria-label="Multiplicador de cashout automático"
                className="w-full bg-transparent font-['Roboto',sans-serif] font-bold text-[12.5px] text-white text-center focus:outline-none min-w-0"
              />
              <button
                type="button"
                disabled={!slot.autoCashoutEnabled}
                onClick={() => onChangeAutoCashoutTarget(slot.id, 2.0)}
                aria-label="Repor multiplicador para 2.00"
                className="text-[#8e939e] hover:text-white ml-0.5 cursor-pointer disabled:cursor-default shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
