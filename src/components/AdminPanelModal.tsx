import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Save,
  Search,
  Send,
  Sliders,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { ADMIN_EMAIL, auth, googleProvider } from '../firebase';
import {
  AppConfigData,
  BroadcastNotificationRecord,
  createBroadcastNotification,
  deleteBroadcastNotification,
  deleteRegistration,
  NotificationType,
  OnlineSessionRecord,
  PushSubscriberRecord,
  RegistrationRecord,
  RegistrationStatus,
  saveAppConfig,
  subscribeAdminNotifications,
  subscribeAdminOnlineSessions,
  subscribeAdminPushSubscribers,
  subscribeAdminRegistrations,
  toggleNotificationActive,
  updateRegistrationStatus,
} from '../services/firestoreService';
import { formatMzn } from '../utils/gameMath';

type AdminTab = 'online' | 'registrations' | 'buttons' | 'notifications';

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  appConfig: AppConfigData;
}

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

function formatDateTime(ms: number): string {
  try {
    return new Date(ms).toLocaleString('pt-MZ', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function isSessionCurrentlyOnline(s: OnlineSessionRecord, nowMs: number): boolean {
  return s.status === 'online' && nowMs - s.lastSeenAtMs <= ONLINE_WINDOW_MS;
}

function getStatusBadge(status: RegistrationStatus) {
  switch (status) {
    case 'converted':
      return 'bg-[#3b82f6]/15 text-[#93c5fd] border-[#3b82f6]/35';
    case 'contacted':
      return 'bg-[#e5a93c]/15 text-[#f4c975] border-[#e5a93c]/35';
    case 'new':
    default:
      return 'bg-[#e50539]/15 text-[#ff6b86] border-[#e50539]/35';
  }
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  open,
  onClose,
  appConfig,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [providerDisabledErr, setProviderDisabledErr] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [signingIn, setSigningIn] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [showLinkPasswordBox, setShowLinkPasswordBox] = useState(false);
  const [linkPasswordValue, setLinkPasswordValue] = useState('');
  const [linkPasswordStatus, setLinkPasswordStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [linkingPassword, setLinkingPassword] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('online');
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(true);
  const [sessions, setSessions] = useState<OnlineSessionRecord[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [notifications, setNotifications] = useState<BroadcastNotificationRecord[]>([]);
  const [pushSubscribers, setPushSubscribers] = useState<PushSubscriberRecord[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const [onlineFilter, setOnlineFilter] = useState<'all' | 'live' | 'goal'>('live');
  const [regSearch, setRegSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [cfgForm, setCfgForm] = useState<AppConfigData>(appConfig);
  const [savingCfg, setSavingCfg] = useState(false);
  const [cfgFeedback, setCfgFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>('promo');
  const [notifActionLabel, setNotifActionLabel] = useState('Criar Conta');
  const [notifActionUrl, setNotifActionUrl] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setCfgForm(appConfig);
  }, [appConfig]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, [open]);

  const isVerifiedAdmin = Boolean(
    user && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && user.emailVerified
  );

  useEffect(() => {
    if (!open || !authReady || !isVerifiedAdmin) return;

    const unsubSessions = subscribeAdminOnlineSessions(setSessions, (err) => {
      console.error('Admin sessions error:', err);
    });
    const unsubRegs = subscribeAdminRegistrations(setRegistrations, (err) => {
      console.error('Admin registrations error:', err);
    });
    const unsubNotifs = subscribeAdminNotifications(setNotifications, (err) => {
      console.error('Admin notifications error:', err);
    });
    const unsubPush = subscribeAdminPushSubscribers(setPushSubscribers, (err) => {
      console.error('Admin push subscribers error:', err);
    });

    return () => {
      unsubSessions();
      unsubRegs();
      unsubNotifs();
      unsubPush();
    };
  }, [open, authReady, isVerifiedAdmin]);

  const liveOnlineCount = useMemo(
    () => sessions.filter((s) => isSessionCurrentlyOnline(s, nowTick)).length,
    [sessions, nowTick]
  );

  const reachedGoalCount = useMemo(
    () => sessions.filter((s) => s.hasReachedGoal).length,
    [sessions]
  );

  const activeNotifsCount = useMemo(
    () => notifications.filter((n) => n.active).length,
    [notifications]
  );

  const totalRegisteredBalance = useMemo(
    () => registrations.reduce((acc, r) => acc + r.balanceAtRegistration, 0),
    [registrations]
  );

  const filteredSessions = useMemo(() => {
    if (onlineFilter === 'live') {
      return sessions.filter((s) => isSessionCurrentlyOnline(s, nowTick));
    }
    if (onlineFilter === 'goal') {
      return sessions.filter((s) => s.hasReachedGoal);
    }
    return sessions;
  }, [sessions, onlineFilter, nowTick]);

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter(
      (r) => r.phone.toLowerCase().includes(q) || r.device.toLowerCase().includes(q)
    );
  }, [registrations, regSearch]);

  if (!open) return null;

  const isAdminEmailMatch = Boolean(
    user && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const firebaseAuthConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
  const hasPasswordLinked = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = loginEmail.trim().toLowerCase();
    if (cleanedEmail !== ADMIN_EMAIL.toLowerCase()) {
      setAuthError('Acesso restrito. Introduza o email de administrador autorizado.');
      return;
    }
    if (!loginPassword || loginPassword.length < 6) {
      setAuthError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }

    setSigningIn(true);
    setAuthError(null);
    setAuthInfo(null);
    setProviderDisabledErr(false);
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanedEmail, loginPassword);
        try {
          await sendEmailVerification(cred.user);
          setVerificationSent(true);
        } catch {
          // verification can also be resent on next screen
        }
      } else {
        await signInWithEmailAndPassword(auth, cleanedEmail, loginPassword);
      }
      setLoginPassword('');
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setProviderDisabledErr(true);
        setAuthError(
          'O método Email/Palavra-passe ainda não está ativado no seu projeto Firebase.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setAuthMode('login');
        setAuthError(
          'Esta conta já existe. Use "Entrar", "Definir / Recuperar senha" ou entre com Google.'
        );
      } else if (code === 'auth/weak-password') {
        setAuthError('Escolha uma palavra-passe mais forte (mínimo 6 caracteres).');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError(
          'Credenciais inválidas ou senha ainda não definida. Se entrou antes com Google, clique em "Definir / Recuperar senha" abaixo ou em "Criar senha".'
        );
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Demasiadas tentativas seguidas. Aguarde alguns minutos e tente novamente.');
      } else {
        setAuthError('Falha ao autenticar. Verifique os dados ou entre com Google abaixo.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendPasswordReset = async () => {
    const cleanedEmail = loginEmail.trim().toLowerCase();
    if (!cleanedEmail || cleanedEmail !== ADMIN_EMAIL.toLowerCase()) {
      setAuthError('Introduza o email de administrador autorizado para definir ou recuperar a senha.');
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    setAuthInfo(null);
    setProviderDisabledErr(false);
    try {
      await sendPasswordResetEmail(auth, cleanedEmail);
      setAuthInfo(
        'Enviámos um link para a sua caixa de entrada. Abra o email para definir a sua palavra-passe e depois entre normalmente.'
      );
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setProviderDisabledErr(true);
        setAuthError('Ative primeiro Email/Palavra-passe na Consola Firebase (botão abaixo).');
      } else {
        setAuthError('Não foi possível enviar o link agora. Verifique se o método Email/Palavra-passe está ativo.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleLinkPasswordToGoogleAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !auth.currentUser.email) return;
    if (linkPasswordValue.length < 6) {
      setLinkPasswordStatus({ type: 'err', text: 'Use pelo menos 6 caracteres.' });
      return;
    }
    setLinkingPassword(true);
    setLinkPasswordStatus(null);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, linkPasswordValue);
      await linkWithCredential(auth.currentUser, cred);
      await auth.currentUser.reload();
      setUser({ ...auth.currentUser } as User);
      setLinkPasswordValue('');
      setLinkPasswordStatus({
        type: 'ok',
        text: 'Senha associada! Já pode iniciar sessão com email e palavra-passe.',
      });
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setLinkPasswordStatus({
          type: 'err',
          text: 'Ative primeiro "Email/Password" na Consola Firebase → Authentication → Sign-in method.',
        });
      } else if (code === 'auth/provider-already-linked') {
        setLinkPasswordStatus({
          type: 'ok',
          text: 'Esta conta já tem palavra-passe associada.',
        });
      } else if (code === 'auth/requires-recent-login') {
        setLinkPasswordStatus({
          type: 'err',
          text: 'Saia e volte a entrar com Google antes de definir a senha.',
        });
      } else {
        setLinkPasswordStatus({
          type: 'err',
          text: 'Não foi possível associar a senha agora.',
        });
      }
    } finally {
      setLinkingPassword(false);
    }
  };

  const handleSendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationSent(true);
    } catch {
      setAuthError('Não foi possível enviar o email agora. Pode entrar com Google abaixo.');
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setCheckingVerify(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setUser({ ...auth.currentUser } as User);
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Erro ao autenticar com Google.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    setVerificationSent(false);
    setShowLinkPasswordBox(false);
    setLinkPasswordStatus(null);
    await signOut(auth);
  };

  const handleCopyPhone = (id: string, phone: string) => {
    try {
      void navigator.clipboard.writeText(phone);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyAllRegistrations = () => {
    const lines = registrations.map(
      (r) =>
        `${r.phone} | ${r.balanceAtRegistration.toFixed(2)} MZN | ${r.status} | ${formatDateTime(r.createdAtMs)}`
    );
    try {
      void navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId('__all__');
      window.setTimeout(() => setCopiedId((c) => (c === '__all__' ? null : c)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingCfg(true);
    setCfgFeedback(null);
    try {
      await saveAppConfig(
        {
          registrationUrl: cfgForm.registrationUrl,
          withdrawButtonText: cfgForm.withdrawButtonText,
          depositButtonText: cfgForm.depositButtonText || 'DEPÓSITO',
          depositButtonUrl: '',
          secondaryButtonText: cfgForm.secondaryButtonText,
          secondaryButtonUrl: cfgForm.secondaryButtonUrl,
          withdrawThreshold: Number(cfgForm.withdrawThreshold) || 3000,
          bubbleTitle: cfgForm.bubbleTitle,
          bubbleMessage: cfgForm.bubbleMessage,
        },
        user.uid
      );
      setCfgFeedback({
        type: 'ok',
        text: 'Alterações guardadas e aplicadas em tempo real.',
      });
    } catch (err) {
      setCfgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao guardar alterações.',
      });
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSendingNotif(true);
    setNotifFeedback(null);
    try {
      await createBroadcastNotification(
        {
          title: notifTitle,
          body: notifBody,
          type: notifType,
          actionLabel: notifActionLabel,
          actionUrl: notifActionUrl,
        },
        user.uid
      );
      setNotifTitle('');
      setNotifBody('');
      setNotifFeedback({
        type: 'ok',
        text: 'Notificação enviada para todos os utilizadores ativos.',
      });
    } catch (err) {
      setNotifFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao enviar notificação.',
      });
    } finally {
      setSendingNotif(false);
    }
  };

  const navItems = [
    { id: 'online' as const, label: 'Online agora', count: liveOnlineCount, Icon: Users },
    {
      id: 'registrations' as const,
      label: 'Registos',
      count: registrations.length,
      Icon: UserCheck,
    },
    { id: 'buttons' as const, label: 'Botões e Link', Icon: Link2 },
    {
      id: 'notifications' as const,
      label: 'Notificações',
      count: activeNotifsCount,
      Icon: Bell,
    },
  ];

  const activeNavMeta = navItems.find((item) => item.id === activeTab) ?? navItems[0];

  const handleSelectNav = (id: AdminTab) => {
    setActiveTab(id);
    setMenuDrawerOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#080a0f] text-[#f1f4f9] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Backoffice ADM"
    >
      {/* Top Operator Bar with Menu Toggle & Breadcrumb */}
      <header className="h-[58px] px-4 sm:px-6 bg-[#10141e] border-b border-[#242b3d] flex items-center justify-between gap-4 shrink-0 shadow-[0_4px_20px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3 min-w-0">
          {user && isVerifiedAdmin && (
            <>
              <button
                type="button"
                onClick={() => setMenuDrawerOpen((v) => !v)}
                aria-label="Abrir menu do painel"
                aria-expanded={menuDrawerOpen}
                className="lg:hidden h-9 px-3 rounded-lg bg-[#e50539] hover:bg-[#f5194d] text-white flex items-center gap-1.5 text-[12.5px] font-bold cursor-pointer shrink-0 shadow-[0_2px_12px_rgba(229,5,57,0.35)] transition-colors"
              >
                <Menu className="w-4 h-4" />
                <span>Menu</span>
              </button>
              <button
                type="button"
                onClick={() => setDesktopMenuOpen((v) => !v)}
                aria-label="Alternar barra lateral"
                aria-expanded={desktopMenuOpen}
                className="hidden lg:flex h-9 w-9 rounded-lg bg-[#191f2e] hover:bg-[#232b40] border border-[#2f374d] text-[#e2e7f2] hover:text-white items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <Menu className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="min-w-0 flex items-center gap-2 text-[14px]">
            <span className="font-extrabold text-white tracking-tight whitespace-nowrap">
              Consola ADM
            </span>
            {user && isVerifiedAdmin && (
              <>
                <span className="text-[#4a546b]" aria-hidden="true">/</span>
                <span className="text-[#f5b841] font-semibold truncate">
                  {activeNavMeta.label}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 rounded-lg bg-[#191f2e] hover:bg-[#252d42] border border-[#2f374d] text-[12px] font-semibold text-[#dce2f0] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Consola"
            className="w-9 h-9 rounded-lg bg-[#191f2e] hover:bg-[#e50539] border border-[#2f374d] hover:border-[#e50539] flex items-center justify-center text-[#dce2f0] hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Authentication Gate */}
      {!authReady ? (
        <div className="flex-1 flex items-center justify-center text-[13px] text-[#8d95a6]">
          A verificar credenciais...
        </div>
      ) : !user ? (
        <div className="flex-1 flex items-center justify-center p-4 overflow-y-auto bg-[#080a0f]">
          <div className="w-full max-w-[392px] rounded-2xl bg-[#111520] border border-[#262e42] p-6 shadow-2xl space-y-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#e50539]">
                <Lock className="w-3.5 h-3.5" />
                <span>Acesso Restrito</span>
              </div>
              <h2 className="mt-1.5 text-[19px] font-extrabold text-white tracking-tight">
                {authMode === 'login' ? 'Entrar na Consola ADM' : 'Criar Senha de Administrador'}
              </h2>
              <p className="mt-1 text-[12.5px] text-[#9ea8be] leading-relaxed">
                {authMode === 'login'
                  ? 'Entre com o seu email e palavra-passe de administrador ou continue com Google.'
                  : 'Defina uma palavra-passe para entrar diretamente com o seu email de administrador.'}
              </p>
            </div>

            {/* Mode Switcher: Entrar vs Criar Senha */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0a0d14] border border-[#22293b]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthInfo(null);
                }}
                className={`h-8 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-[#1c2335] text-white'
                    : 'text-[#8c96ad] hover:text-white'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                  setAuthInfo(null);
                }}
                className={`h-8 rounded-lg text-[12px] font-bold transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-[#1c2335] text-white'
                    : 'text-[#8c96ad] hover:text-white'
                }`}
              >
                Criar senha
              </button>
            </div>

            <form onSubmit={handleEmailPasswordLogin} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[#bcc6db] mb-1.5">
                  Email de Administrador
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7c879f] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Introduza o seu email"
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#0a0d14] border border-[#283045] text-[13.5px] text-white placeholder:text-[#5c657a] focus:outline-none focus:border-[#e50539]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[12px] font-semibold text-[#bcc6db]">
                    Palavra-passe
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => void handleSendPasswordReset()}
                      disabled={signingIn}
                      className="text-[11px] font-semibold text-[#f5b841] hover:underline cursor-pointer"
                    >
                      Definir / Recuperar senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7c879f] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full h-10 pl-9 pr-10 rounded-xl bg-[#0a0d14] border border-[#283045] text-[13.5px] text-white placeholder:text-[#5c657a] focus:outline-none focus:border-[#e50539]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c96ad] hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authInfo && (
                <p className="text-[12px] text-[#93c5fd] bg-[#132036] border border-[#253c63] rounded-xl px-3 py-2.5 leading-snug">
                  {authInfo}
                </p>
              )}

              {authError && (
                <div className="text-[12px] text-[#ff8aa0] bg-[#2a1219] border border-[#612132] rounded-xl px-3 py-2.5 space-y-2 leading-snug">
                  <p>{authError}</p>
                  {providerDisabledErr && (
                    <div className="pt-1 border-t border-[#612132]/70 space-y-1.5 text-[11.5px] text-[#e4dbe0]">
                      <p>
                        1. Abra a Consola Firebase abaixo → clique em{' '}
                        <strong className="text-white">Email/Password</strong> → ative e clique em{' '}
                        <strong className="text-white">Guardar</strong>.
                      </p>
                      <a
                        href={firebaseAuthConsoleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#f5b841] font-bold hover:underline"
                      >
                        <span>Ativar Email/Palavra-passe no Firebase</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full h-10 rounded-xl bg-[#e50539] hover:bg-[#f21044] disabled:opacity-60 text-white font-bold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {signingIn
                    ? 'A processar...'
                    : authMode === 'signup'
                      ? 'Criar Senha e Entrar'
                      : 'Iniciar Sessão'}
                </span>
              </button>
            </form>

            <div className="flex items-center gap-2 text-[11px] text-[#7c879f]">
              <span className="h-px flex-1 bg-[#232a3d]" />
              <span>ou</span>
              <span className="h-px flex-1 bg-[#232a3d]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="w-full h-10 rounded-xl bg-[#192030] hover:bg-[#232c42] border border-[#303a52] disabled:opacity-60 text-white font-semibold text-[13px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Continuar com Google</span>
            </button>
          </div>
        </div>
      ) : isAdminEmailMatch && !user.emailVerified ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-[380px] rounded-2xl bg-[#141720] border border-[#2a2f3d] p-6 space-y-4">
            <h2 className="text-[16px] font-bold text-white">Confirme o seu email</h2>
            <p className="text-[12.5px] text-[#98a0b2] leading-relaxed">
              Para aceder à base de dados protegida, verifique o seu email de administrador ou continue com Google.
            </p>
            {verificationSent && (
              <p className="text-[12px] text-[#93c5fd] bg-[#132036] border border-[#253c63] rounded-xl px-3 py-2">
                Link enviado para a sua caixa de entrada. Após confirmar, clique em atualizar.
              </p>
            )}
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleSendVerification}
                className="w-full h-10 rounded-xl bg-[#e50539] hover:bg-[#f21849] text-white text-[13px] font-bold cursor-pointer"
              >
                Enviar email de verificação
              </button>
              <button
                type="button"
                onClick={handleRefreshVerification}
                disabled={checkingVerify}
                className="w-full h-10 rounded-xl bg-[#1f2430] hover:bg-[#282e3d] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingVerify ? 'animate-spin' : ''}`} />
                <span>Já confirmei — Atualizar</span>
              </button>
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full h-10 rounded-xl bg-[#272c3a] hover:bg-[#32384a] text-white text-[13px] font-semibold cursor-pointer"
              >
                Continuar com Google
              </button>
            </div>
          </div>
        </div>
      ) : !isVerifiedAdmin ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] rounded-2xl bg-[#141720] border border-[#4a222c] p-6 text-center space-y-4">
            <h2 className="text-[16px] font-bold text-[#ff6b81]">Conta sem permissão</h2>
            <p className="text-[13px] text-[#9ea6b8]">
              Esta conta não tem acesso de administrador.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-10 rounded-xl bg-[#232733] hover:bg-[#2d3242] text-white text-[13px] font-semibold cursor-pointer"
            >
              Sair e trocar de conta
            </button>
          </div>
        </div>
      ) : (
        /* Authenticated Backoffice Shell: Slide-Over Mobile Menu + Collapsible Desktop Sidebar + Main Workspace */
        <div className="relative flex-1 flex min-h-0 overflow-hidden">
          {/* Mobile Slide-Over Menu Drawer */}
          {menuDrawerOpen && (
            <div className="lg:hidden fixed inset-0 z-[80] flex">
              <div
                className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
                onClick={() => setMenuDrawerOpen(false)}
              />
              <aside className="relative z-10 w-[268px] max-w-[82vw] h-full bg-[#11141c] border-r border-[#222734] flex flex-col p-4 shadow-2xl">
                <div className="pb-3.5 mb-3 border-b border-[#202431] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-bold text-white tracking-tight">Menu ADM</p>
                    <p className="text-[11px] text-[#7c8496] truncate max-w-[180px]">
                      Sessão autorizada
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuDrawerOpen(false)}
                    aria-label="Fechar menu"
                    className="w-8 h-8 rounded-lg bg-[#191d28] text-[#aeb6c7] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <nav className="space-y-1 flex-1" aria-label="Navegação ADM">
                  {navItems.map(({ id, label, count, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectNav(id)}
                        className={`w-full h-11 px-3 rounded-xl text-[13.5px] font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1c2130] text-white border border-[#2f3649]'
                            : 'text-[#9aa3b6] hover:text-white hover:bg-[#161a24] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${active ? 'text-[#e50539]' : 'text-[#6d768a]'}`}
                          />
                          <span className="truncate">{label}</span>
                        </span>
                        {typeof count === 'number' && (
                          <span
                            className={`font-game-balance tabular-nums text-[12px] font-bold ${
                              active ? 'text-white' : 'text-[#7f889c]'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                <div className="pt-3 mt-3 border-t border-[#202431] space-y-2.5">
                  {!hasPasswordLinked && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowLinkPasswordBox((v) => !v);
                        setLinkPasswordStatus(null);
                      }}
                      className="w-full h-9 rounded-xl bg-[#182032] hover:bg-[#222c44] border border-[#2d3a58] text-[12px] font-semibold text-[#f5b841] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Definir senha de email</span>
                    </button>
                  )}
                  {showLinkPasswordBox && !hasPasswordLinked && (
                    <form onSubmit={handleLinkPasswordToGoogleAccount} className="space-y-2">
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={linkPasswordValue}
                        onChange={(e) => setLinkPasswordValue(e.target.value)}
                        placeholder="Nova senha (6+ chars)"
                        className="w-full h-9 px-2.5 rounded-lg bg-[#0a0d14] border border-[#2b344a] text-[12px] text-white focus:outline-none focus:border-[#e50539]"
                      />
                      <button
                        type="submit"
                        disabled={linkingPassword}
                        className="w-full h-8 rounded-lg bg-[#e50539] hover:bg-[#f21044] text-white text-[12px] font-bold cursor-pointer"
                      >
                        {linkingPassword ? 'A guardar...' : 'Associar senha'}
                      </button>
                      {linkPasswordStatus && (
                        <p
                          className={`text-[11px] leading-snug ${
                            linkPasswordStatus.type === 'ok' ? 'text-[#93c5fd]' : 'text-[#ff8aa0]'
                          }`}
                        >
                          {linkPasswordStatus.text}
                        </p>
                      )}
                    </form>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full h-9 rounded-xl bg-[#191d28] hover:bg-[#232837] border border-[#2a3040] text-[12.5px] font-semibold text-[#d2d7e3] hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Terminar sessão</span>
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* Desktop Collapsible Sidebar Menu */}
          {desktopMenuOpen && (
            <aside className="hidden lg:flex lg:w-[224px] bg-[#10141e] border-r border-[#22283a] flex-col p-3.5 shrink-0">
              <p className="px-2.5 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#8c96ad]">
                Menu
              </p>
              <nav className="space-y-1 flex-1" aria-label="Navegação ADM Desktop">
                {navItems.map(({ id, label, count, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectNav(id)}
                      className={`w-full h-10 px-3 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1c2335] text-white border border-[#323c56]'
                          : 'text-[#a2acc2] hover:text-white hover:bg-[#171c29] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${active ? 'text-[#e50539]' : 'text-[#7c879f]'}`}
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      {typeof count === 'number' && (
                        <span
                          className={`font-game-balance tabular-nums text-[12px] font-bold ${
                            active ? 'text-white' : 'text-[#8c96ad]'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="pt-3 mt-3 border-t border-[#22283a] space-y-2 text-[11.5px]">
                {!hasPasswordLinked && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLinkPasswordBox((v) => !v);
                      setLinkPasswordStatus(null);
                    }}
                    className="w-full h-8 rounded-lg bg-[#182032] hover:bg-[#222c44] border border-[#2d3a58] text-[11.5px] font-semibold text-[#f5b841] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Definir senha de email</span>
                  </button>
                )}
                {showLinkPasswordBox && !hasPasswordLinked && (
                  <form onSubmit={handleLinkPasswordToGoogleAccount} className="space-y-1.5">
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={linkPasswordValue}
                      onChange={(e) => setLinkPasswordValue(e.target.value)}
                      placeholder="Nova senha (6+ chars)"
                      className="w-full h-8 px-2.5 rounded-lg bg-[#0a0d14] border border-[#2b344a] text-[12px] text-white focus:outline-none focus:border-[#e50539]"
                    />
                    <button
                      type="submit"
                      disabled={linkingPassword}
                      className="w-full h-8 rounded-lg bg-[#e50539] hover:bg-[#f21044] text-white text-[11.5px] font-bold cursor-pointer"
                    >
                      {linkingPassword ? 'A guardar...' : 'Associar senha'}
                    </button>
                    {linkPasswordStatus && (
                      <p
                        className={`text-[11px] leading-snug ${
                          linkPasswordStatus.type === 'ok' ? 'text-[#93c5fd]' : 'text-[#ff8aa0]'
                        }`}
                      >
                        {linkPasswordStatus.text}
                      </p>
                    )}
                  </form>
                )}
                <p className="text-[11px] text-[#8c96ad] truncate">Sessão autorizada</p>
              </div>
            </aside>
          )}

          {/* Main Content Workspace */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="max-w-[1080px] mx-auto space-y-5">
              {/* Clean Single-Elevation High-Contrast Tabular KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#111520] border border-[#262e42] p-4 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#bcc6db]">
                    <span>Online agora</span>
                    <Activity className="w-4 h-4 text-[#ff1f4b]" />
                  </div>
                  <p className="mt-2 font-game-balance tabular-nums text-[27px] font-extrabold text-white leading-none tracking-[-0.02em]">
                    {liveOnlineCount}
                  </p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#95a2bc] tabular-nums">
                    {sessions.length} sessões registadas
                  </p>
                </div>

                <div className="rounded-xl bg-[#111520] border border-[#262e42] p-4 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#bcc6db]">
                    <span>Registos</span>
                    <UserCheck className="w-4 h-4 text-[#f5b841]" />
                  </div>
                  <p className="mt-2 font-game-balance tabular-nums text-[27px] font-extrabold text-white leading-none tracking-[-0.02em]">
                    {registrations.length}
                  </p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#95a2bc] tabular-nums">
                    {registrations.filter((r) => r.status === 'new').length} pendentes
                  </p>
                </div>

                <div className="rounded-xl bg-[#111520] border border-[#262e42] p-4 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#bcc6db]">
                    <span>Volume registado</span>
                    <Wallet className="w-4 h-4 text-[#3b82f6]" />
                  </div>
                  <p className="mt-2 font-game-balance tabular-nums text-[23px] sm:text-[25px] font-extrabold text-white leading-none tracking-[-0.02em] truncate">
                    {formatMzn(totalRegisteredBalance)}
                  </p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#95a2bc] tabular-nums">
                    {reachedGoalCount} atingiram a meta
                  </p>
                </div>

                <div className="rounded-xl bg-[#111520] border border-[#262e42] p-4 shadow-[0_6px_20px_rgba(0,0,0,0.3)]">
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[#bcc6db]">
                    <span>Notificações ativas</span>
                    <Bell className="w-4 h-4 text-[#a855f7]" />
                  </div>
                  <p className="mt-2 font-game-balance tabular-nums text-[27px] font-extrabold text-white leading-none tracking-[-0.02em]">
                    {activeNotifsCount}
                  </p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#95a2bc] tabular-nums">
                    {notifications.length} no histórico
                  </p>
                </div>
              </div>

              {/* TAB 1: ONLINE USERS TABLE */}
              {activeTab === 'online' && (
                <div className="rounded-xl bg-[#13161f] border border-[#232734] overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#212532] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[14.5px] font-bold text-white">Sessões em Tempo Real</h2>
                      <p className="text-[12px] text-[#838b9d]">
                        Jogadores conectados, saldo virtual e estado da sessão
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-[#0d1016] p-1 rounded-lg border border-[#222734]">
                      {[
                        { id: 'live' as const, label: `Ativos (${liveOnlineCount})` },
                        {
                          id: 'goal' as const,
                          label: `Saldo ${Math.round(appConfig.withdrawThreshold || 3000)}+ (${reachedGoalCount})`,
                        },
                        { id: 'all' as const, label: `Todos (${sessions.length})` },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setOnlineFilter(f.id)}
                          className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold cursor-pointer transition-colors ${
                            onlineFilter === f.id
                              ? 'bg-[#222735] text-white'
                              : 'text-[#848c9f] hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredSessions.length === 0 ? (
                    <div className="p-8 text-center text-[13px] text-[#7e8799]">
                      Sem sessões neste filtro.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#0e121c] border-b border-[#252d40] text-[11px] uppercase tracking-[0.06em] text-[#9aa6be]">
                            <th className="py-2.5 px-4 font-bold">Jogador</th>
                            <th className="py-2.5 px-3 font-bold">Dispositivo</th>
                            <th className="py-2.5 px-3 font-bold text-right">Saldo Atual</th>
                            <th className="py-2.5 px-3 font-bold text-right">Máximo</th>
                            <th className="py-2.5 px-3 font-bold">Estado</th>
                            <th className="py-2.5 px-4 font-bold text-right">Atividade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1d212d] text-[13px]">
                          {filteredSessions.map((s) => {
                            const online = isSessionCurrentlyOnline(s, nowTick);
                            return (
                              <tr key={s.sessionId} className="hover:bg-[#171b26] transition-colors">
                                <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                                  <span className="inline-flex items-center gap-2">
                                    <span
                                      className={`w-2 h-2 rounded-full ${
                                        online ? 'bg-[#3b82f6]' : 'bg-[#4b5263]'
                                      }`}
                                    />
                                    {s.playerTag}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-[#9ea6b8] whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5 text-[12px]">
                                    <Smartphone className="w-3.5 h-3.5 text-[#70788c]" />
                                    {s.device}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-right font-game-balance font-bold text-white whitespace-nowrap">
                                  {formatMzn(s.balance)} MZN
                                </td>
                                <td className="py-3 px-3 text-right font-game-balance text-[#9ea6b8] whitespace-nowrap">
                                  {formatMzn(s.highestBalance)} MZN
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <div className="flex items-center gap-1.5">
                                    {s.registeredPhone ? (
                                      <span className="px-2 py-0.5 rounded-md bg-[#3b82f6]/15 border border-[#3b82f6]/35 text-[#93c5fd] text-[11px] font-semibold">
                                        Registado
                                      </span>
                                    ) : s.hasReachedGoal ? (
                                      <span className="px-2 py-0.5 rounded-md bg-[#e5a93c]/15 border border-[#e5a93c]/35 text-[#f4c975] text-[11px] font-semibold">
                                        Atingiu meta
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-md bg-[#1f2430] text-[#959eb2] text-[11px] font-medium">
                                        {online ? 'A jogar' : 'Offline'}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-right text-[12px] text-[#7c8496] whitespace-nowrap">
                                  {formatDateTime(s.lastSeenAtMs)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: REGISTERED USERS TABLE */}
              {activeTab === 'registrations' && (
                <div className="rounded-xl bg-[#13161f] border border-[#232734] overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#212532] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[14.5px] font-bold text-white">
                        Contactos Registados ({registrations.length})
                      </h2>
                      <p className="text-[12px] text-[#838b9d]">
                        Números de quem autorizou ser contactado
                      </p>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:w-[220px]">
                        <Search className="w-3.5 h-3.5 text-[#727a8c] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Filtrar número..."
                          value={regSearch}
                          onChange={(e) => setRegSearch(e.target.value)}
                          className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[12.5px] text-white placeholder:text-[#5d6577] focus:outline-none focus:border-[#e50539]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyAllRegistrations}
                        disabled={registrations.length === 0}
                        className="h-9 px-3 rounded-lg bg-[#1d222e] hover:bg-[#272d3d] disabled:opacity-40 border border-[#2d3446] text-[12px] font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedId === '__all__' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#f0b44a]" />
                            <span>Lista copiada</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar lista</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {filteredRegistrations.length === 0 ? (
                    <div className="p-8 text-center text-[13px] text-[#7e8799]">
                      Nenhum número registado ainda.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#0e121c] border-b border-[#252d40] text-[11px] uppercase tracking-[0.06em] text-[#9aa6be]">
                            <th className="py-2.5 px-4 font-bold">Telefone</th>
                            <th className="py-2.5 px-3 font-bold text-right">Saldo Total</th>
                            <th className="py-2.5 px-3 font-bold">Canal / Dispositivo</th>
                            <th className="py-2.5 px-3 font-bold">Data</th>
                            <th className="py-2.5 px-3 font-bold">Estado</th>
                            <th className="py-2.5 px-4 font-bold text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1d212d] text-[13px]">
                          {filteredRegistrations.map((reg) => {
                            const waDigits = reg.phone.replace(/\D/g, '');
                            return (
                              <tr
                                key={reg.registrationId}
                                className="hover:bg-[#171b26] transition-colors"
                              >
                                <td className="py-3 px-4 font-game-balance font-bold text-white whitespace-nowrap">
                                  {reg.phone}
                                </td>
                                <td className="py-3 px-3 text-right font-game-balance font-bold text-[#f0c05a] whitespace-nowrap">
                                  {formatMzn(reg.balanceAtRegistration)} MZN
                                </td>
                                <td className="py-3 px-3 text-[12px] text-[#9ea6b8] whitespace-nowrap">
                                  {reg.device}
                                </td>
                                <td className="py-3 px-3 text-[12px] text-[#81899c] whitespace-nowrap">
                                  {formatDateTime(reg.createdAtMs)}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <select
                                    aria-label="Estado do registo"
                                    value={reg.status}
                                    onChange={(e) =>
                                      void updateRegistrationStatus(
                                        reg.registrationId,
                                        e.target.value as RegistrationStatus
                                      )
                                    }
                                    className={`h-7 px-2 rounded-md border text-[11.5px] font-semibold focus:outline-none cursor-pointer ${getStatusBadge(reg.status)}`}
                                  >
                                    <option value="new" className="bg-[#141720] text-white">
                                      Novo
                                    </option>
                                    <option value="contacted" className="bg-[#141720] text-white">
                                      Contactado
                                    </option>
                                    <option value="converted" className="bg-[#141720] text-white">
                                      Convertido
                                    </option>
                                  </select>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyPhone(reg.registrationId, reg.phone)}
                                      title="Copiar número"
                                      className="h-7 px-2 rounded-md bg-[#1e2330] hover:bg-[#2a3042] text-[11px] text-[#cbd2e0] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      {copiedId === reg.registrationId ? (
                                        <Check className="w-3 h-3 text-[#60a5fa]" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                      <span>{copiedId === reg.registrationId ? 'Copiado' : 'Copiar'}</span>
                                    </button>
                                    {waDigits.length >= 8 && (
                                      <a
                                        href={`https://wa.me/${waDigits}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Abrir WhatsApp"
                                        className="h-7 px-2 rounded-md bg-[#1e2538] hover:bg-[#27314a] border border-[#2f3c5c] text-[11px] font-semibold text-[#93c5fd] inline-flex items-center gap-1"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        <span>Contactar</span>
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => void deleteRegistration(reg.registrationId)}
                                      title="Eliminar"
                                      className="w-7 h-7 rounded-md bg-[#28161c] hover:bg-[#3b1c26] text-[#ff7388] flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: EDIT BUTTONS & REGISTRATION LINK */}
              {activeTab === 'buttons' && (
                <form
                  onSubmit={handleSaveConfig}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                >
                  <div className="lg:col-span-7 rounded-xl bg-[#13161f] border border-[#232734] p-5 space-y-4">
                    <div className="flex items-center gap-2 pb-2 border-b border-[#212532]">
                      <Sliders className="w-4 h-4 text-[#ff3b5c]" />
                      <h2 className="text-[14.5px] font-bold text-white">
                        Links da casa parceira
                      </h2>
                    </div>

                    <div className="space-y-3.5">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1">
                          Link de afiliado
                        </label>
                        <input
                          type="url"
                          value={cfgForm.registrationUrl}
                          onChange={(e) =>
                            setCfgForm((prev) => ({ ...prev, registrationUrl: e.target.value }))
                          }
                          placeholder="Cole aqui o seu link..."
                          className="w-full h-10 px-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[13px] text-white placeholder:text-[#586073] focus:outline-none focus:border-[#e50539]"
                        />
                      </div>

                      <p className="text-[12px] text-[#a4acc0] leading-relaxed">
                        Os avisos de saldo virtual, publicidade e +18 são fixos e aparecem sempre antes do link.
                      </p>

                      <div className="pt-2 border-t border-[#212532] grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1">
                            Segundo Botão (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={cfgForm.secondaryButtonText}
                            onChange={(e) =>
                              setCfgForm((prev) => ({
                                ...prev,
                                secondaryButtonText: e.target.value,
                              }))
                            }
                            placeholder="Ex: Suporte ao Cliente"
                            className="w-full h-10 px-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[13px] text-white placeholder:text-[#586073] focus:outline-none focus:border-[#e50539]"
                          />
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1">
                            Link do Segundo Botão (opcional)
                          </label>
                          <input
                            type="url"
                            value={cfgForm.secondaryButtonUrl}
                            onChange={(e) =>
                              setCfgForm((prev) => ({
                                ...prev,
                                secondaryButtonUrl: e.target.value,
                              }))
                            }
                            placeholder="Cole aqui o seu link (opcional)"
                            className="w-full h-10 px-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[13px] text-white placeholder:text-[#586073] focus:outline-none focus:border-[#e50539]"
                          />
                        </div>
                      </div>
                    </div>

                    {cfgFeedback && (
                      <div
                        className={`rounded-lg px-3.5 py-2.5 text-[12.5px] font-semibold ${
                          cfgFeedback.type === 'ok'
                            ? 'bg-[#132138] border border-[#274472] text-[#93c5fd]'
                            : 'bg-[#2c141a] border border-[#5e2330] text-[#ff7b8b]'
                        }`}
                      >
                        {cfgFeedback.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={savingCfg}
                      className="w-full h-10 rounded-lg bg-[#e50539] hover:bg-[#f21849] disabled:opacity-60 text-white font-bold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingCfg ? 'A guardar...' : 'Guardar Configurações'}</span>
                    </button>
                  </div>

                </form>
              )}

              {/* TAB 4: SEND NOTIFICATIONS */}
              {activeTab === 'notifications' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <form
                    onSubmit={handleSendNotification}
                    className="lg:col-span-5 rounded-xl bg-[#13161f] border border-[#232734] p-5 space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#212532]">
                      <div className="flex items-center gap-2">
                        <Send className="w-4 h-4 text-[#ff3b5c]" />
                        <h2 className="text-[14.5px] font-bold text-white">
                          Nova Notificação Push
                        </h2>
                      </div>
                      <span className="text-[11px] font-semibold text-[#93c5fd] tabular-nums">
                        {pushSubscribers.filter((p) => p.active).length} Push FCM
                      </span>
                    </div>

                    <p className="text-[11.5px] text-[#9aa4b8] leading-relaxed bg-[#0d1016] border border-[#23293a] rounded-lg px-3 py-2">
                      Todas as notificações abrem a janela da casa parceira, com os avisos da demo. Não prometas ganhos nem levantamentos do saldo virtual.
                    </p>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1.5">
                        Categoria
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'promo', label: 'Aviso' },
                            { id: 'bonus', label: 'Bónus' },
                            { id: 'alert', label: 'Urgente' },
                          ] as const
                        ).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setNotifType(t.id)}
                            className={`h-8 rounded-lg text-[11.5px] font-semibold cursor-pointer transition-colors ${
                              notifType === t.id
                                ? 'bg-[#e50539] text-white'
                                : 'bg-[#0d1016] border border-[#252a38] text-[#98a1b5] hover:text-white'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1">
                        Título *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={notifTitle}
                        onChange={(e) => setNotifTitle(e.target.value)}
                        placeholder="Ex: Nova casa parceira disponível"
                        className="w-full h-10 px-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[13px] text-white placeholder:text-[#586073] focus:outline-none focus:border-[#e50539]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1">
                        Mensagem *
                      </label>
                      <textarea
                        rows={3}
                        required
                        maxLength={500}
                        value={notifBody}
                        onChange={(e) => setNotifBody(e.target.value)}
                        placeholder="Texto entregue em tempo real aos jogadores..."
                        className="w-full p-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[13px] text-white placeholder:text-[#586073] focus:outline-none focus:border-[#e50539] resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#a4acc0] mb-1">
                          Botão (opcional)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={notifActionLabel}
                          onChange={(e) => setNotifActionLabel(e.target.value)}
                          placeholder="Abrir"
                          className="w-full h-9 px-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[12.5px] text-white focus:outline-none focus:border-[#e50539]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[12px] font-semibold text-[#a4acc0]">
                            Link (opcional)
                          </label>
                          {appConfig.registrationUrl && (
                            <button
                              type="button"
                              onClick={() => setNotifActionUrl(appConfig.registrationUrl)}
                              className="text-[10.5px] font-semibold text-[#60a5fa] hover:underline cursor-pointer"
                            >
                              Usar link registo
                            </button>
                          )}
                        </div>
                        <input
                          type="url"
                          value={notifActionUrl}
                          onChange={(e) => setNotifActionUrl(e.target.value)}
                          placeholder="Cole aqui o link (opcional)"
                          className="w-full h-9 px-3 rounded-lg bg-[#0d1016] border border-[#252a38] text-[12.5px] text-white placeholder:text-[#586073] focus:outline-none focus:border-[#e50539]"
                        />
                      </div>
                    </div>

                    {notifFeedback && (
                      <div
                        className={`rounded-lg px-3.5 py-2.5 text-[12px] font-semibold ${
                          notifFeedback.type === 'ok'
                            ? 'bg-[#132138] border border-[#274472] text-[#93c5fd]'
                            : 'bg-[#2c141a] border border-[#5e2330] text-[#ff7b8b]'
                        }`}
                      >
                        {notifFeedback.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={sendingNotif}
                      className="w-full h-10 rounded-lg bg-[#e50539] hover:bg-[#f21849] disabled:opacity-60 text-white font-bold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      <span>{sendingNotif ? 'A enviar...' : 'Enviar Agora'}</span>
                    </button>
                  </form>

                  {/* Sent Notifications List */}
                  <div className="lg:col-span-7 rounded-xl bg-[#13161f] border border-[#232734] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-[#212532]">
                      <h3 className="text-[14px] font-bold text-white">
                        Notificações Enviadas ({notifications.length})
                      </h3>
                      <p className="text-[12px] text-[#838b9d]">
                        Controle quais mensagens permanecem ativas no site
                      </p>
                    </div>

                    <div className="divide-y divide-[#1d212d]">
                      {notifications.length === 0 ? (
                        <div className="p-8 text-center text-[13px] text-[#7e8799]">
                          Nenhuma notificação enviada ainda.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.notificationId}
                            className="p-4 flex items-start justify-between gap-3 hover:bg-[#171b26]"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                                    n.active
                                      ? 'bg-[#3b82f6]/15 text-[#93c5fd]'
                                      : 'bg-[#222634] text-[#8790a3]'
                                  }`}
                                >
                                  {n.active ? 'Ativa' : 'Pausada'}
                                </span>
                                <span className="text-[11px] text-[#7a8295]">
                                  {formatDateTime(n.createdAtMs)}
                                </span>
                              </div>
                              <h4 className="text-[13.5px] font-bold text-white">{n.title}</h4>
                              <p className="text-[12.5px] text-[#aab2c3] leading-relaxed">
                                {n.body}
                              </p>
                              {n.actionUrl && (
                                <p className="text-[11px] text-[#e5a93c] truncate">
                                  {n.actionLabel || 'Abrir'} → {n.actionUrl}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleNotificationActive(n.notificationId, !n.active)
                                }
                                title={n.active ? 'Pausar' : 'Reativar'}
                                className="w-8 h-8 rounded-lg bg-[#1e2330] hover:bg-[#2a3042] text-[#cbd2e0] flex items-center justify-center cursor-pointer"
                              >
                                {n.active ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteBroadcastNotification(n.notificationId)}
                                title="Eliminar"
                                className="w-8 h-8 rounded-lg bg-[#28161c] hover:bg-[#3b1c26] text-[#ff7388] flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
