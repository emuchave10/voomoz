import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Menu, X } from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { BrandWordmark } from './components/Brand';
import { GameCanvas } from './components/GameCanvas';
import { BetControlPanel } from './components/BetControlPanel';
import { SessionPanel } from './components/SessionPanel';
import { MultiplierHistoryBar } from './components/MultiplierHistoryBar';
import { GameMenuDropdown } from './components/GameMenuDropdown';
import {
  ActiveMenuModal,
  GameMenuModals,
  USER_AVATAR_OPTIONS,
} from './components/GameMenuModals';
import { EntryGateModals } from './components/EntryGateModals';
import {
  LivePushBanner,
  NotificationInboxModal,
} from './components/UserNotificationCenter';
import { PartnerModal } from './components/PartnerModal';
import {
  AppConfigData,
  BroadcastNotificationRecord,
  createOnlineSession,
  DEFAULT_APP_CONFIG,
  detectDeviceLabel,
  getOrCreatePlayerId,
  getOrCreatePlayerTag,
  getOrCreateSessionId,
  HTTP_URL_PATTERN,
  subscribeActiveNotifications,
  subscribeAppConfig,
  updateOnlineSession,
} from './services/firestoreService';
import {
  buildRegistrationConfirmedNotification,
  dispatchSystemNotification,
  subscribeDeviceToFcmPush,
  subscribeForegroundFcmMessages,
} from './services/pushNotificationService';
import {
  BetSlotState,
  GamePhase,
  LiveBetRow,
  MyBetRecord,
  RoundHistoryItem,
  WinToast,
} from './types/game';
import {
  formatMultiplier,
  formatMzn,
  generateCrashPoint,
  multiplierAtTime,
} from './utils/gameMath';
import { soundEngine } from './utils/sound';

const INITIAL_START_BALANCE = 1000;
const DEFAULT_BET_AMOUNT = 10;
const MIN_BET_AMOUNT = 1;
const MAX_BET_AMOUNT = 25000;
const WAIT_DURATION_MS = 5000;
const CRASH_PAUSE_MS = 3200;

export default function App() {
  const [entryGatePassed, setEntryGatePassed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.sessionStorage.getItem('voomoz_entry_done_v4') === 'true';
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
  const [history, setHistory] = useState<RoundHistoryItem[]>([]);
  const [liveBets, setLiveBets] = useState<LiveBetRow[]>([]);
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
  const [dockNotice, setDockNotice] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState(USER_AVATAR_OPTIONS[0]);
  // Real-time Firebase: Live Config, Online Presence, Push Notifications & Admin Panel
  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const playerIdRef = useRef<string>(getOrCreatePlayerId());
  const playerTagRef = useRef<string>(getOrCreatePlayerTag());
  const deviceLabelRef = useRef<string>(detectDeviceLabel());
  const highestBalanceRef = useRef<number>(INITIAL_START_BALANCE);

  const [appConfig, setAppConfig] = useState<AppConfigData>(DEFAULT_APP_CONFIG);
  const [partnerOpen, setPartnerOpen] = useState<boolean>(false);
  const [registeredPhone, setRegisteredPhone] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('voomoz_registered_phone_v1');
    } catch {
      return null;
    }
  });
  const [adminOpen, setAdminOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hash = window.location.hash.toLowerCase();
    const path = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return hash === '#admin' || path === '/admin' || params.get('admin') === '1';
  });
  const logoTapTimestampsRef = useRef<number[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [liveNotifications, setLiveNotifications] = useState<BroadcastNotificationRecord[]>([]);
  const [localNotifications, setLocalNotifications] = useState<BroadcastNotificationRecord[]>([]);
  const [activePushBanner, setActivePushBanner] = useState<BroadcastNotificationRecord | null>(null);
  const bannerTimerRef = useRef<number>(0);
  const [seenNotifIds, setSeenNotifIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('voomoz_seen_notifs_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const seenNotifIdsRef = useRef<string[]>(seenNotifIds);
  seenNotifIdsRef.current = seenNotifIds;
  const registeredPhoneRef = useRef<string | null>(registeredPhone);
  registeredPhoneRef.current = registeredPhone;
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const appConfigRef = useRef<AppConfigData>(appConfig);
  appConfigRef.current = appConfig;

  const markNotificationsSeen = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setSeenNotifIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(-80);
      try {
        window.localStorage.setItem('voomoz_seen_notifs_v1', JSON.stringify(merged));
      } catch {
        // ignore storage errors
      }
      return merged;
    });
  }, []);

  const presentNotification = useCallback(
    (
      record: BroadcastNotificationRecord,
      options?: { storeLocally?: boolean; playSound?: boolean; showBanner?: boolean }
    ) => {
      const storeLocally = options?.storeLocally ?? true;
      const playSound = options?.playSound ?? true;
      const showBanner = options?.showBanner ?? true;

      if (storeLocally) {
        setLocalNotifications((prev) =>
          [record, ...prev.filter((item) => item.notificationId !== record.notificationId)].slice(
            0,
            25
          )
        );
      }

      if (showBanner) {
        setActivePushBanner(record);
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = window.setTimeout(() => {
          setActivePushBanner((curr) =>
            curr?.notificationId === record.notificationId ? null : curr
          );
        }, 10000);
      }

      if (playSound && soundEnabledRef.current) {
        soundEngine.playCashout();
      }

      const registerUrl =
        record.actionUrl && HTTP_URL_PATTERN.test(record.actionUrl)
          ? record.actionUrl
          : appConfigRef.current.registrationUrl;

      void dispatchSystemNotification({
        title: record.title,
        body: record.body,
        type: record.type,
        registerUrl,
        tag: record.notificationId,
      });
    },
    []
  );

  // As notificações abrem sempre a janela com os avisos, nunca o link direto.
  const openPartner = useCallback(() => setPartnerOpen(true), []);

  const handleRequestBrowserNotifPermission = useCallback(async () => {
    const res = await subscribeDeviceToFcmPush(sessionIdRef.current, true);
    setBrowserNotifPermission(res.permission);
  }, []);

  const handleSecretAdminLogoTap = useCallback(() => {
    const now = Date.now();
    const recent = [...logoTapTimestampsRef.current.filter((t) => now - t < 2500), now];
    logoTapTimestampsRef.current = recent;
    if (recent.length >= 5) {
      logoTapTimestampsRef.current = [];
      setMenuOpen(false);
      setAdminOpen(true);
    }
  }, []);

  // Purge legacy cached keys from older versions so stale state never resurfaces
  useEffect(() => {
    try {
      const legacyKeys = [
        'voomoz_age_verified_18_v1',
        'voomoz_age_verified_18_v2',
        'voomoz_vip_entered_v1',
        'voomoz_vip_entered_v2',
      ];
      legacyKeys.forEach((k) => {
        window.localStorage.removeItem(k);
        window.sessionStorage.removeItem(k);
      });
    } catch {
      // ignore storage limits
    }
  }, []);

  // Support opening Admin Panel via #admin hash change
  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash.toLowerCase() === '#admin') {
        setAdminOpen(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Live Firestore App Config subscription (registration links, button labels, bubble threshold)
  useEffect(() => {
    return subscribeAppConfig((cfg) => {
      setAppConfig(cfg);
    });
  }, []);

  // Live Firestore Active Broadcast Notifications subscription
  useEffect(() => {
    const unsub = subscribeActiveNotifications((all) => {
      // Avisos de "levantamento" não se aplicam a uma demo com saldo virtual.
      const items = all.filter((n) => n.type !== 'withdraw');
      setLiveNotifications(items);
      if (items.length === 0) return;

      const newestUnseen = items.find((n) => !seenNotifIdsRef.current.includes(n.notificationId));
      if (newestUnseen) {
        markNotificationsSeen([newestUnseen.notificationId]);
        presentNotification(newestUnseen, {
          storeLocally: false,
          playSound: true,
          showBanner: true,
        });
      }
    });

    return () => {
      unsub();
    };
  }, [markNotificationsSeen, presentNotification]);

  // FCM Push Token Registration + Foreground Push Listener + SW Click Action Bridge
  useEffect(() => {
    if (!entryGatePassed) return;

    // Auto-register FCM token when browser permission is already granted
    void subscribeDeviceToFcmPush(sessionIdRef.current, false).then((res) => {
      setBrowserNotifPermission(res.permission);
    });

    // Listen for foreground FCM pushes
    const unsubFcm = subscribeForegroundFcmMessages((incoming) => {
      if (incoming.type === 'withdraw') return;
      presentNotification(incoming, { storeLocally: true, playSound: true, showBanner: true });
    });

    // Clique numa notificação do sistema (?notifAction=...)
    const params = new URLSearchParams(window.location.search);
    if (params.has('notifAction')) {
      openPartner();
      params.delete('notifAction');
      const nextSearch = params.toString();
      window.history.replaceState(
        null,
        '',
        window.location.pathname + (nextSearch ? `?${nextSearch}` : '') + window.location.hash
      );
    }

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATION_ACTION') openPartner();
    };
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    return () => {
      unsubFcm();
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, [
    entryGatePassed,
    presentNotification,
    openPartner,
  ]);

  // Live Online Session Presence in Firestore (mount + 40s heartbeat + pagehide offline)
  useEffect(() => {
    const sid = sessionIdRef.current;
    void createOnlineSession({
      sessionId: sid,
      playerTag: playerTagRef.current,
      balance: balanceRef.current,
      highestBalance: highestBalanceRef.current,
      hasReachedGoal: highestBalanceRef.current >= appConfigRef.current.withdrawThreshold,
      registeredPhone: Boolean(registeredPhoneRef.current),
      device: deviceLabelRef.current,
    });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void updateOnlineSession(sid, {
        balance: balanceRef.current,
        highestBalance: highestBalanceRef.current,
        hasReachedGoal: highestBalanceRef.current >= appConfigRef.current.withdrawThreshold,
        registeredPhone: Boolean(registeredPhoneRef.current),
        status: 'online',
      });
    }, 40000);

    const handleLeave = () => {
      void updateOnlineSession(sid, {
        balance: balanceRef.current,
        highestBalance: highestBalanceRef.current,
        hasReachedGoal: highestBalanceRef.current >= appConfigRef.current.withdrawThreshold,
        registeredPhone: Boolean(registeredPhoneRef.current),
        status: 'offline',
      });
    };

    window.addEventListener('pagehide', handleLeave);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('pagehide', handleLeave);
      handleLeave();
    };
  }, []);

  useEffect(() => {
    highestBalanceRef.current = Math.max(highestBalanceRef.current, balance);
  }, [balance]);

  const showDockNotice = useCallback((msg: string) => {
    setDockNotice(msg);
    window.setTimeout(() => {
      setDockNotice((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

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
    setLiveBets([]);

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

      setLiveBets(userRows);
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
  const allNotifications = React.useMemo(() => {
    const seen = new Set<string>();
    const combined: BroadcastNotificationRecord[] = [];
    for (const item of [...liveNotifications, ...localNotifications]) {
      if (seen.has(item.notificationId)) continue;
      seen.add(item.notificationId);
      combined.push(item);
    }
    return combined.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [liveNotifications, localNotifications]);
  const unreadNotificationsCount = allNotifications.filter(
    (n) => !seenNotifIds.includes(n.notificationId)
  ).length;
  const handleEntryComplete = useCallback(() => {
    setEntryGatePassed(true);
  }, []);

  return (
    <div className="min-h-screen bg-[#0e0e0f] text-[#f4f5f7] flex flex-col">
      {/* Facebook/Instagram External Browser Redirect + 18+ Age Gate + Terms + Processing */}
      <EntryGateModals onEntryComplete={handleEntryComplete} />

      {/* Do not render the VooMoz game until +18, Terms, and Processing have completed */}
      {entryGatePassed && (
        <>

      <LivePushBanner
        notification={activePushBanner}
        onDismiss={() => setActivePushBanner(null)}
        onOpenPartner={openPartner}
      />

      {/* Exact Official Game Floating Top Cash Out Notification matching IMG_20261206_220853_108_88efd64a.jpg */}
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
        <header className="h-[52px] bg-[#0d2b2a] border-b border-[#1c4a47] px-2.5 sm:px-4 flex items-center justify-between gap-2">
        <div onClick={handleSecretAdminLogoTap} className="shrink-0">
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
            onClick={openPartner}
            className="h-9 px-3 sm:px-4 rounded-full bg-[#0b7f75] hover:bg-[#0d9488] text-white font-bold text-[12.5px] hidden sm:flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            Casa parceira
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          {/* 1. Official Game Hamburger Menu FIRST */}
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
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-0.5 w-2 h-2 rounded-full bg-[#e50539] ring-2 ring-[#1b1c1d]" />
              )}
            </button>

            <GameMenuDropdown
              open={menuOpen}
              onClose={() => setMenuOpen(false)}
              playerId={playerIdRef.current}
              userAvatar={userAvatar}
              soundEnabled={soundEnabled}
              musicEnabled={musicEnabled}
              animationEnabled={animationEnabled}
              onToggleSound={handleToggleSound}
              onToggleMusic={handleToggleMusic}
              onToggleAnimation={handleToggleAnimation}
              onOpenModal={openMenuModal}
              onOpenNotifications={() => {
                setMenuOpen(false);
                setNotificationsOpen(true);
                markNotificationsSeen(allNotifications.map((n) => n.notificationId));
              }}
              unreadNotificationsCount={unreadNotificationsCount}
              onGoHome={() => {
                setMenuOpen(false);
                setActiveMenuModal(null);
              }}
            />
          </div>

        </div>
        </header>
        <p className="bg-[#ffb238] text-[#2b1a00] text-center text-[11px] sm:text-[12px] font-bold px-1 py-1">
          DEMO · Saldo virtual, sem valor monetário. Não pode ser levantado.
        </p>
      </div>

      {/* Main Game 2-Column Layout (Mobile: History -> Canvas -> Bet Panels -> Live Bets; Desktop: Live Bets Left, Game Right) */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-2 sm:px-3 pt-1.5 pb-4 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        <div className="order-2 lg:order-1 lg:col-span-4 xl:col-span-3">
          <SessionPanel roundBets={liveBets} myBets={myBets} />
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
            onClick={openPartner}
            className="sm:hidden h-11 w-full rounded-[14px] bg-[#0b7f75] text-white font-bold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer"
          >
            Casa parceira · Publicidade +18
          </button>
        </div>
      </main>

      <footer className="max-w-[1440px] w-full mx-auto px-4 pb-6 text-[12px] text-[#9aa0ad] leading-relaxed">
        +18. Simulador gratuito com resultados aleatórios e retorno teórico de 97%: a longo prazo, o
        jogador perde. O site contém links de afiliado. Se o jogo deixar de ser diversão, para e procura
        ajuda.
      </footer>

      {/* Subtle Floating Toast */}
      {dockNotice && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1f2228]/95 border border-[#383c46] text-xs font-semibold text-white shadow-xl whitespace-nowrap">
          {dockNotice}
        </div>
      )}

      <PartnerModal
        open={partnerOpen}
        onClose={() => setPartnerOpen(false)}
        balance={balance}
        config={appConfig}
        sessionId={sessionIdRef.current}
        device={deviceLabelRef.current}
        registeredPhone={registeredPhone}
        onRegistered={(phone) => {
          setRegisteredPhone(phone);
          try {
            window.localStorage.setItem('voomoz_registered_phone_v1', phone);
          } catch {
            // ignore storage restrictions
          }
          showDockNotice('Contacto guardado. Obrigado!');
          presentNotification(buildRegistrationConfirmedNotification(phone), {
            storeLocally: true,
            playSound: true,
            showBanner: false,
          });
        }}
      />

      {/* User Notification Inbox & Browser Push Opt-In */}
      <NotificationInboxModal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={allNotifications}
        browserPermission={browserNotifPermission}
        onRequestBrowserPermission={() => void handleRequestBrowserNotifPermission()}
        onOpenPartner={openPartner}
      />

      {/* Complete Real-Time Admin Panel (Painel ADM) */}
      <AdminPanelModal
        open={adminOpen}
        onClose={() => {
          setAdminOpen(false);
          if (window.location.hash.toLowerCase() === '#admin') {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        appConfig={appConfig}
      />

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
