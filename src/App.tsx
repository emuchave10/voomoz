import { useCallback, useEffect, useRef, useState } from 'react';
import { ChartColumn, Menu, MessageSquare, X } from 'lucide-react';
import { BrandWordmark } from './components/Brand';
import { GameCanvas } from './components/GameCanvas';
import { BetControlPanel } from './components/BetControlPanel';
import { LiveBetsSidebar } from './components/LiveBetsSidebar';
import { SimulatedChat } from './components/SimulatedChat';
import { StudyPanel } from './components/StudyPanel';
import { MultiplierHistoryBar } from './components/MultiplierHistoryBar';
import { GameMenuDropdown } from './components/GameMenuDropdown';
import {
  ActiveMenuModal,
  GameMenuModals,
  USER_AVATAR_OPTIONS,
} from './components/GameMenuModals';
import { ENTRY_STORAGE_KEY, EntryGateModals } from './components/EntryGateModals';
import {
  BetSlotState,
  GamePhase,
  LiveBetRow,
  MyBetRecord,
  PreviousRound,
  RoundHistoryItem,
  WinToast,
} from './types/game';
import {
  formatMultiplier,
  formatMzn,
  generateCrashPoint,
  multiplierAtTime,
} from './utils/gameMath';
import { generateSimulatedBets } from './utils/simulatedPlayers';
import { soundEngine } from './utils/sound';

const INITIAL_START_BALANCE = 1000;
const DEFAULT_BET_AMOUNT = 10;
const MIN_BET_AMOUNT = 1;
const MAX_BET_AMOUNT = 25000;
const WAIT_DURATION_MS = 5000;
const CRASH_PAUSE_MS = 3200;
const MAX_SESSION_ROUNDS = 1000;

export default function App() {
  const [entryGatePassed, setEntryGatePassed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.sessionStorage.getItem(ENTRY_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [balance, setBalance] = useState<number>(INITIAL_START_BALANCE);
  const [phase, setPhase] = useState<GamePhase>('WAITING');
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [crashPoint, setCrashPoint] = useState<number>(2.45);
  const [flightTimeSec, setFlightTimeSec] = useState<number>(0);
  const [waitProgress, setWaitProgress] = useState<number>(1);
  const [roundNumber, setRoundNumber] = useState<number>(1);

  const MAX_HISTORY_ROUNDS = 26;
  const [history, setHistory] = useState<RoundHistoryItem[]>(() =>
    // Rondas de exemplo, geradas com a mesma fórmula do jogo.
    Array.from({ length: MAX_HISTORY_ROUNDS }, (_, i) => ({
      id: `inicial-${i}`,
      multiplier: generateCrashPoint(),
      timestamp: Date.now(),
    }))
  );
  const [liveBets, setLiveBets] = useState<LiveBetRow[]>([]);
  const [previousRound, setPreviousRound] = useState<PreviousRound | null>(null);
  const [sessionRounds, setSessionRounds] = useState<number[]>([]);
  const [myBets, setMyBets] = useState<MyBetRecord[]>([]);
  const [winToasts, setWinToasts] = useState<WinToast[]>([]);
  const [showSecondPanel, setShowSecondPanel] = useState<boolean>(true);

  const [slots, setSlots] = useState<[BetSlotState, BetSlotState]>([
    {
      id: 1,
      amount: DEFAULT_BET_AMOUNT,
      status: 'IDLE',
      queuedForNextRound: false,
      mode: 'MANUAL',
      autoBet: false,
      autoCashoutEnabled: false,
      autoCashoutTarget: 2.0,
    },
    {
      id: 2,
      amount: DEFAULT_BET_AMOUNT,
      status: 'IDLE',
      queuedForNextRound: false,
      mode: 'MANUAL',
      autoBet: false,
      autoCashoutEnabled: false,
      autoCashoutTarget: 2.0,
    },
  ]);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [animationEnabled, setAnimationEnabled] = useState<boolean>(true);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [activeMenuModal, setActiveMenuModal] = useState<ActiveMenuModal>(null);
  const [userAvatar, setUserAvatar] = useState(USER_AVATAR_OPTIONS[0]);
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [studyOpen, setStudyOpen] = useState<boolean>(false);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const liveBetsRef = useRef(liveBets);
  liveBetsRef.current = liveBets;

  const balanceRef = useRef(balance);
  balanceRef.current = balance;

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const multiplierRef = useRef(multiplier);
  multiplierRef.current = multiplier;

  const roundNumberRef = useRef(roundNumber);
  roundNumberRef.current = roundNumber;

  const userAvatarRef = useRef(userAvatar);
  userAvatarRef.current = userAvatar;

  const pushWinToast = useCallback(
    (slotId: 1 | 2, mult: number, payout: number) => {
      const id = `${Date.now()}-${slotId}-${Math.random()}`;
      setWinToasts((prev) => [...prev, { id, slotId, multiplier: mult, payout }]);
      setTimeout(() => {
        setWinToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissWinToast = useCallback((id: string) => {
    setWinToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const executeCashout = useCallback(
    (slotId: 1 | 2, cashoutMult: number) => {
      const targetSlot = slotsRef.current.find((s) => s.id === slotId);
      if (!targetSlot || targetSlot.status !== 'ACTIVE') return;

      // Atualiza já a referência para a mesma aposta não ser paga duas vezes.
      slotsRef.current = slotsRef.current.map((s) =>
        s.id === slotId ? { ...s, status: 'IDLE' as const, queuedForNextRound: false } : s
      ) as [BetSlotState, BetSlotState];

      const payout = Number((targetSlot.amount * cashoutMult).toFixed(2));

      soundEngine.playCashout();
      setBalance((prev) => Number((prev + payout).toFixed(2)));

      setSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'IDLE',
                queuedForNextRound: false,
                lastWin: { multiplier: cashoutMult, payout },
              }
            : s
        ) as [BetSlotState, BetSlotState]
      );

      setLiveBets((prev) =>
        prev.map((row) =>
          row.isUser && row.slotId === slotId && row.cashedOutAt === null
            ? { ...row, cashedOutAt: cashoutMult, payout }
            : row
        )
      );

      setMyBets((prev) => [
        {
          id: `my-${Date.now()}-${slotId}`,
          timestamp: Date.now(),
          betAmount: targetSlot.amount,
          cashoutMultiplier: cashoutMult,
          payout,
          roundCrash: cashoutMult,
          won: true,
        },
        ...prev.slice(0, 49),
      ]);

      pushWinToast(slotId, cashoutMult, payout);
    },
    [pushWinToast]
  );

  useEffect(() => {
    if (!entryGatePassed) return;

    let rafId = 0;
    let currentPhase: GamePhase = 'WAITING';
    let phaseStartTime = performance.now();
    let targetCrash = generateCrashPoint();
    let activeRound = 1;

    setCrashPoint(targetCrash);
    setLiveBets(generateSimulatedBets(activeRound));

    const startWaitingRound = (now: number) => {
      currentPhase = 'WAITING';
      phaseStartTime = now;
      activeRound += 1;
      roundNumberRef.current = activeRound;
      setRoundNumber(activeRound);
      setPhase('WAITING');
      setMultiplier(1.0);
      setFlightTimeSec(0);
      setWaitProgress(1);

      let runningBal = balanceRef.current;
      const userRows: LiveBetRow[] = [];

      const nextSlots = slotsRef.current.map((slot) => {
        if (slot.status === 'QUEUED') {
          userRows.push({
            id: `user-${activeRound}-${slot.id}`,
            username: `Você (Aposta ${slot.id})`,
            avatarId: userAvatarRef.current.id,
            avatarBg: userAvatarRef.current.bg,
            initials: userAvatarRef.current.initials,
            betAmount: slot.amount,
            targetCashout: null,
            cashedOutAt: null,
            payout: null,
            isUser: true,
            slotId: slot.id,
          });
          return { ...slot, queuedForNextRound: false };
        }

        if (
          slot.autoBet &&
          slot.amount >= MIN_BET_AMOUNT &&
          slot.amount <= MAX_BET_AMOUNT &&
          runningBal >= slot.amount
        ) {
          runningBal = Number((runningBal - slot.amount).toFixed(2));
          userRows.push({
            id: `user-${activeRound}-${slot.id}`,
            username: `Você (Aposta ${slot.id})`,
            avatarId: userAvatarRef.current.id,
            avatarBg: userAvatarRef.current.bg,
            initials: userAvatarRef.current.initials,
            betAmount: slot.amount,
            targetCashout: null,
            cashedOutAt: null,
            payout: null,
            isUser: true,
            slotId: slot.id,
          });
          return { ...slot, status: 'QUEUED' as const, queuedForNextRound: false };
        }

        return slot;
      }) as [BetSlotState, BetSlotState];

      if (runningBal !== balanceRef.current) {
        setBalance(runningBal);
      }
      setSlots(nextSlots);

      setLiveBets([...userRows, ...generateSimulatedBets(activeRound)]);
    };

    const startFlying = (now: number) => {
      currentPhase = 'FLYING';
      phaseStartTime = now;
      targetCrash = generateCrashPoint();
      setCrashPoint(targetCrash);
      setPhase('FLYING');
      setMultiplier(1.0);
      setFlightTimeSec(0);

      soundEngine.playTakeoff();

      setSlots((prev) =>
        prev.map((s) =>
          s.status === 'QUEUED' && !s.queuedForNextRound
            ? { ...s, status: 'ACTIVE' }
            : s
        ) as [BetSlotState, BetSlotState]
      );
    };

    const triggerCrash = (now: number, finalCrash: number) => {
      currentPhase = 'CRASHED';
      phaseStartTime = now;
      setPhase('CRASHED');
      setMultiplier(finalCrash);
      soundEngine.playDeparture();
      setPreviousRound({ crash: finalCrash, bets: liveBetsRef.current });
      setSessionRounds((prev) => [...prev, finalCrash].slice(-MAX_SESSION_ROUNDS));

      setHistory((prev) => [
        {
          id: `round-${activeRound}-${Date.now()}`,
          multiplier: finalCrash,
          timestamp: Date.now(),
        },
        ...prev.slice(0, MAX_HISTORY_ROUNDS - 1),
      ]);

      const bustedSlots = slotsRef.current.filter((s) => s.status === 'ACTIVE');
      if (bustedSlots.length > 0) {
        setSlots((prev) =>
          prev.map((s) =>
            s.status === 'ACTIVE'
              ? { ...s, status: 'IDLE', queuedForNextRound: false }
              : s
          ) as [BetSlotState, BetSlotState]
        );

        const lossRecords: MyBetRecord[] = bustedSlots.map((s) => ({
          id: `loss-${Date.now()}-${s.id}`,
          timestamp: Date.now(),
          betAmount: s.amount,
          cashoutMultiplier: null,
          payout: 0,
          roundCrash: finalCrash,
          won: false,
        }));

        setMyBets((prev) => [...lossRecords, ...prev].slice(0, 50));
      }
    };

    let lastBarTickMs = 0;

    const tick = (now: number) => {
      const elapsedMs = now - phaseStartTime;

      if (currentPhase === 'WAITING') {
        const remaining = Math.max(0, 1 - elapsedMs / WAIT_DURATION_MS);
        if (elapsedMs - lastBarTickMs >= 33 || remaining <= 0) {
          lastBarTickMs = elapsedMs;
          setWaitProgress(remaining);
        }
        if (elapsedMs >= WAIT_DURATION_MS) {
          lastBarTickMs = 0;
          startFlying(now);
        }
      } else if (currentPhase === 'FLYING') {
        const elapsedSec = elapsedMs / 1000;
        const currentMult = multiplierAtTime(elapsedSec);

        // Cashouts automáticos primeiro: um alvo até ao ponto de saída é sempre pago,
        // mesmo que ambos ocorram no mesmo fotograma.
        slotsRef.current.forEach((slot) => {
          if (
            slot.status === 'ACTIVE' &&
            slot.autoCashoutEnabled &&
            slot.autoCashoutTarget <= targetCrash &&
            currentMult >= slot.autoCashoutTarget
          ) {
            executeCashout(slot.id, slot.autoCashoutTarget);
          }
        });

        if (currentMult > targetCrash) {
          triggerCrash(now, targetCrash);
        } else {
          if (currentMult !== multiplierRef.current) {
            setMultiplier(currentMult);
          }

        }
      } else if (currentPhase === 'CRASHED') {
        if (elapsedMs >= CRASH_PAUSE_MS) {
          startWaitingRound(now);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [entryGatePassed, executeCashout]);

  useEffect(() => {
    soundEngine.setEntryGatePassed(entryGatePassed);
    if (!entryGatePassed) return;

    const unlock = () => {
      soundEngine.tryUnlockMusic();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [entryGatePassed]);

  const handleChangeAmount = (slotId: 1 | 2, amount: number) => {
    const safeAmount = Math.min(MAX_BET_AMOUNT, Math.max(0, amount));
    setSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, amount: safeAmount } : s)) as [
        BetSlotState,
        BetSlotState,
      ]
    );
  };

  const handleSetMode = (slotId: 1 | 2, mode: 'MANUAL' | 'AUTO') => {
    setSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, mode } : s)) as [
        BetSlotState,
        BetSlotState,
      ]
    );
  };

  const handleToggleAutoBet = (slotId: 1 | 2) => {
    setSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, autoBet: !s.autoBet } : s)) as [
        BetSlotState,
        BetSlotState,
      ]
    );
  };

  const handleToggleAutoCashout = (slotId: 1 | 2) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slotId
          ? { ...s, autoCashoutEnabled: !s.autoCashoutEnabled }
          : s
      ) as [BetSlotState, BetSlotState]
    );
  };

  const handleChangeAutoCashoutTarget = (slotId: 1 | 2, target: number) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.id === slotId ? { ...s, autoCashoutTarget: target } : s
      ) as [BetSlotState, BetSlotState]
    );
  };

  const handlePlaceOrCancelBet = (slotId: 1 | 2) => {
    const slot = slotsRef.current.find((s) => s.id === slotId);
    if (!slot) return;

    if (slot.status === 'QUEUED') {
      setBalance((prev) => Number((prev + slot.amount).toFixed(2)));
      setSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? { ...s, status: 'IDLE', queuedForNextRound: false }
            : s
        ) as [BetSlotState, BetSlotState]
      );
      setLiveBets((prev) =>
        prev.filter((row) => !(row.isUser && row.slotId === slotId && row.cashedOutAt === null))
      );
      return;
    }

    if (slot.status === 'IDLE') {
      if (
        slot.amount < MIN_BET_AMOUNT ||
        slot.amount > MAX_BET_AMOUNT ||
        slot.amount > balanceRef.current
      ) {
        return;
      }
      const isQueuedForNext = phaseRef.current !== 'WAITING';

      setBalance((prev) => Number((prev - slot.amount).toFixed(2)));
      setSlots((prev) =>
        prev.map((s) =>
          s.id === slotId
            ? {
                ...s,
                status: 'QUEUED',
                queuedForNextRound: isQueuedForNext,
              }
            : s
        ) as [BetSlotState, BetSlotState]
      );

      if (!isQueuedForNext) {
        const userRow: LiveBetRow = {
          id: `user-${roundNumberRef.current}-${slotId}-${Date.now()}`,
          username: `Você (Aposta ${slotId})`,
          avatarId: userAvatarRef.current.id,
          avatarBg: userAvatarRef.current.bg,
          initials: userAvatarRef.current.initials,
          betAmount: slot.amount,
          targetCashout: null,
          cashedOutAt: null,
          payout: null,
          isUser: true,
          slotId,
        };
        setLiveBets((prev) => [userRow, ...prev].sort((a, b) => b.betAmount - a.betAmount));
      }
    }
  };

  const handleCashout = (slotId: 1 | 2) => {
    executeCashout(slotId, multiplierRef.current);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundEngine.setMusicEnabled(next);
  };

  const handleToggleAnimation = () => {
    setAnimationEnabled((prev) => !prev);
  };

  const handleReloadBalance = () => {
    setBalance(INITIAL_START_BALANCE);
    setMenuOpen(false);
  };

  const openMenuModal = (modal: ActiveMenuModal) => {
    setMenuOpen(false);
    setActiveMenuModal(modal);
  };

  const hasAnyActiveOrQueuedBet = slots.some((s) => s.status !== 'IDLE');
  const isLowBalance = balance < MIN_BET_AMOUNT && !hasAnyActiveOrQueuedBet;
  const handleEntryComplete = useCallback(() => {
    setEntryGatePassed(true);
  }, []);

  return (
    <div className="min-h-screen bg-[#0e0e0f] text-[#f4f5f7] flex flex-col">
      <EntryGateModals onEntryComplete={handleEntryComplete} />

      {/* Do not render the VooMoz game until +18, Terms, and Processing have completed */}
      {entryGatePassed && (
        <>

      {winToasts.length > 0 && (
        <div className="pointer-events-none fixed top-2 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[392px] flex flex-col items-center gap-2">
          {winToasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto w-full h-[58px] sm:h-[62px] pl-5 pr-3 rounded-full bg-[#123d05]/98 border border-[#47a81a] shadow-[0_10px_28px_rgba(0,0,0,0.82)] flex items-center justify-between gap-2.5"
            >
              {/* Left Column: Muted Sage "Cash out realizado!" + Large Crisp White Multiplier */}
              <div className="flex-1 min-w-0 flex flex-col items-center justify-center leading-tight">
                <span className="text-[12.5px] sm:text-[13px] font-normal text-[#96b888] whitespace-nowrap">
                  Cash out realizado!
                </span>
                <span className="font-game-balance text-[21px] sm:text-[23px] font-medium text-white tracking-[-0.01em] leading-none mt-0.5 whitespace-nowrap">
                  {formatMultiplier(toast.multiplier)}
                </span>
              </div>

              {/* Center-Right Bright Green Inner Win Pill with Subtle Decorative Outline Stars */}
              <div className="relative flex flex-col items-center justify-center min-w-[164px] sm:min-w-[184px] h-[46px] sm:h-[48px] px-7 rounded-full bg-gradient-to-b from-[#55c714] to-[#41ab0a] shadow-inner overflow-hidden shrink-0">

                <span className="relative z-10 text-[12.5px] sm:text-[13px] font-bold text-white leading-tight whitespace-nowrap">
                  Ganho demo
                </span>
                <span className="relative z-10 font-game-balance text-[20px] sm:text-[22px] font-extrabold text-white leading-none tracking-[-0.01em] mt-0.5 whitespace-nowrap">
                  {toast.payout.toFixed(2)}
                </span>
              </div>

              {/* Far Right Bold Close (×) Button */}
              <button
                type="button"
                onClick={() => dismissWinToast(toast.id)}
                aria-label="Fechar notificação de cash out"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#7ea172] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-[18px] h-[18px] stroke-[3]" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="sticky top-0 z-40 select-none">
        <header className="h-[50px] bg-[#1b1c1d] border-b border-[#252628] px-2.5 sm:px-4 flex items-center justify-between gap-2">
        <div className="shrink-0">
          <BrandWordmark className="text-[19px] sm:text-[22px]" />
        </div>

        <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
          {/* Crisp High-Contrast Game Green Balance + Silver MZN */}
          <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0 leading-none">
            <span className="font-game-balance text-[16.5px] sm:text-[18px] font-extrabold text-[#2ec712] tracking-[-0.01em]">
              {formatMzn(balance)}
            </span>
            <span className="font-game-balance text-[14.5px] sm:text-[15.5px] font-medium text-[#b8bec9] tracking-[0.02em]">
              <span className="hidden sm:inline">MZN </span>
              <span className="text-[#ffb238] font-bold">demo</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStudyOpen(true)}
            className="h-9 px-4 rounded-full bg-[#e50539] hover:bg-[#f01a4c] text-white font-bold text-[13px] hidden sm:flex items-center gap-2 cursor-pointer shrink-0"
          >
            <ChartColumn className="w-4 h-4" />
            Como funciona
          </button>

          <div className="relative flex items-center">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
              }}
              aria-label="Abrir menu"
              aria-expanded={menuOpen}
              className={`relative h-8 px-1 rounded-md flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                menuOpen
                  ? 'bg-[#2c2e35] brightness-125'
                  : 'hover:bg-white/5 hover:brightness-125'
              }`}
            >
              <Menu className="w-6 h-6 text-white" />
            </button>

            <GameMenuDropdown
              open={menuOpen}
              onClose={() => setMenuOpen(false)}
              userAvatar={userAvatar}
              soundEnabled={soundEnabled}
              musicEnabled={musicEnabled}
              animationEnabled={animationEnabled}
              onToggleSound={handleToggleSound}
              onToggleMusic={handleToggleMusic}
              onToggleAnimation={handleToggleAnimation}
              onOpenModal={openMenuModal}
              onOpenStudy={() => {
                setMenuOpen(false);
                setStudyOpen(true);
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-label="Abrir chat simulado"
            className="h-8 px-1 rounded-md flex items-center justify-center hover:bg-white/5 cursor-pointer shrink-0"
          >
            <MessageSquare className="w-[22px] h-[22px] text-white" />
          </button>
        </div>
        </header>
        <p className="bg-[#ffb238] text-[#2b1a00] text-center text-[11px] sm:text-[12px] font-bold px-1 py-1">
          ESTUDO · Saldo virtual. Sem dinheiro real nem levantamentos.
        </p>
      </div>

      {/* Main Game 2-Column Layout (Mobile: History -> Canvas -> Bet Panels -> Live Bets; Desktop: Live Bets Left, Game Right) */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-2 sm:px-3 pt-1.5 pb-4 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        <div className="order-2 lg:order-1 lg:col-span-4 xl:col-span-3">
          <LiveBetsSidebar
            liveBets={liveBets}
            previousRound={previousRound}
            myBets={myBets}
            phase={phase}
            multiplier={multiplier}
          />
        </div>

        <div className="order-1 lg:order-2 lg:col-span-8 xl:col-span-9 flex flex-col gap-2 min-w-0">
          <MultiplierHistoryBar history={history} />

          <GameCanvas
            phase={phase}
            multiplier={multiplier}
            crashPoint={crashPoint}
            flightTimeSec={flightTimeSec}
            waitProgress={waitProgress}
            winToasts={winToasts}
            onDismissToast={dismissWinToast}
            animationEnabled={animationEnabled}
            isLowBalance={isLowBalance}
            onReloadBalance={handleReloadBalance}
          />

          <div
            className={`grid grid-cols-1 gap-2 ${
              showSecondPanel ? 'md:grid-cols-2' : 'md:grid-cols-1'
            }`}
          >
            <BetControlPanel
              slot={slots[0]}
              phase={phase}
              multiplier={multiplier}
              balance={balance}
              onChangeAmount={handleChangeAmount}
              onSetMode={handleSetMode}
              onToggleAutoBet={handleToggleAutoBet}
              onToggleAutoCashout={handleToggleAutoCashout}
              onChangeAutoCashoutTarget={handleChangeAutoCashoutTarget}
              onPlaceOrCancelBet={handlePlaceOrCancelBet}
              onCashout={handleCashout}
              panelToggleMode={!showSecondPanel ? 'SHOW_SECOND' : undefined}
              onToggleSecondPanel={() => setShowSecondPanel(true)}
            />
            {showSecondPanel && (
              <BetControlPanel
                slot={slots[1]}
                phase={phase}
                multiplier={multiplier}
                balance={balance}
                onChangeAmount={handleChangeAmount}
                onSetMode={handleSetMode}
                onToggleAutoBet={handleToggleAutoBet}
                onToggleAutoCashout={handleToggleAutoCashout}
                onChangeAutoCashoutTarget={handleChangeAutoCashoutTarget}
                onPlaceOrCancelBet={handlePlaceOrCancelBet}
                onCashout={handleCashout}
                panelToggleMode="HIDE_SECOND"
                onToggleSecondPanel={() => setShowSecondPanel(false)}
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => setStudyOpen(true)}
            className="sm:hidden h-11 w-full rounded-[14px] bg-[#e50539] text-white font-bold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer"
          >
            <ChartColumn className="w-4 h-4" />
            Como funciona o jogo
          </button>
        </div>
      </main>

      <footer className="max-w-[1440px] w-full mx-auto px-4 pb-6 text-[12px] text-[#9aa0ad] leading-relaxed">
        +18. Projeto de estudo com saldo virtual. Os jogadores e o chat são simulados. O retorno teórico é
        de 97%: a longo prazo, o jogador perde. Se o jogo deixar de ser diversão, para e procura ajuda.
      </footer>

      <SimulatedChat open={chatOpen} onClose={() => setChatOpen(false)} lastCrash={previousRound?.crash ?? null} />
      <StudyPanel open={studyOpen} onClose={() => setStudyOpen(false)} rounds={sessionRounds} myBets={myBets} />

      <GameMenuModals
        activeModal={activeMenuModal}
        onClose={() => setActiveMenuModal(null)}
        onOpenModal={setActiveMenuModal}
        myBets={myBets}
        userAvatar={userAvatar}
        onSelectAvatar={setUserAvatar}
      />
        </>
      )}
    </div>
  );
}
