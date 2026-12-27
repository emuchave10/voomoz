import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const PHONE_PATTERN = /^[+0-9 ()-]+$/;
export const HTTP_URL_PATTERN = /^https?:\/\/.+/;
export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export interface AppConfigData {
  registrationUrl: string;
  withdrawButtonText: string;
  depositButtonText: string;
  depositButtonUrl: string;
  secondaryButtonText: string;
  secondaryButtonUrl: string;
  withdrawThreshold: number;
  bubbleTitle: string;
  bubbleMessage: string;
  updatedBy?: string;
  updatedAt?: number;
}

const LEGACY_DEFAULT_REGISTRATION_URLS = new Set([
  'https://www.betpawa.co.mz/signup',
]);

export const DEFAULT_APP_CONFIG: AppConfigData = {
  registrationUrl: '',
  withdrawButtonText: 'CRIAR CONTA REAL (+18)',
  depositButtonText: 'DEPÓSITO',
  depositButtonUrl: '',
  secondaryButtonText: '',
  secondaryButtonUrl: '',
  withdrawThreshold: 3000,
  bubbleTitle: 'Casa parceira',
  bubbleMessage:
    'O saldo nesta página é virtual. Para jogar com dinheiro real e efetuar levantamentos, crie uma conta na operadora parceira (+18).',
};

export interface OnlineSessionRecord {
  sessionId: string;
  playerTag: string;
  balance: number;
  highestBalance: number;
  hasReachedGoal: boolean;
  registeredPhone: boolean;
  status: 'online' | 'offline';
  device: string;
  createdAtMs: number;
  lastSeenAtMs: number;
}

export type RegistrationStatus = 'new' | 'contacted' | 'converted';

export interface RegistrationRecord {
  registrationId: string;
  sessionId: string;
  phone: string;
  balanceAtRegistration: number;
  status: RegistrationStatus;
  source: 'withdraw_bubble' | 'manual';
  device: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type NotificationType = 'promo' | 'withdraw' | 'bonus' | 'alert';

export interface BroadcastNotificationRecord {
  notificationId: string;
  title: string;
  body: string;
  type: NotificationType;
  actionLabel: string;
  actionUrl: string;
  active: boolean;
  createdBy: string;
  createdAtMs: number;
}

export interface PushSubscriberRecord {
  subscriberId: string;
  sessionId: string;
  token: string;
  device: string;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'number') {
    return val;
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    const sec = Number((val as { seconds: number }).seconds);
    return Number.isFinite(sec) ? sec * 1000 : Date.now();
  }
  return Date.now();
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  const raw = `${prefix}_${stamp}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
  return raw.slice(0, 64);
}

export function getOrCreateSessionId(): string {
  const key = 'voomoz_live_session_id_v1';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing && existing.length >= 4 && existing.length <= 128 && SAFE_ID_PATTERN.test(existing)) {
      return existing;
    }
    const created = generateSafeId('sess');
    window.sessionStorage.setItem(key, created);
    return created;
  } catch {
    return generateSafeId('sess');
  }
}

export function getOrCreatePlayerId(): string {
  const key = 'voomoz_player_numeric_id_v2';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^\d{6}$/.test(existing) && existing !== '799081') return existing;
    let num = Math.floor(210000 + Math.random() * 760000);
    if (num === 799081) num += 137;
    const id = String(num);
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return String(Math.floor(210000 + Math.random() * 760000));
  }
}

export function getOrCreatePlayerTag(): string {
  return `Jogador #${getOrCreatePlayerId()}`;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mobile/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim().slice(0, 500);
  if (!trimmed) return '';
  if (HTTP_URL_PATTERN.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) {
    return `https://${trimmed}`.slice(0, 500);
  }
  return '';
}

export function normalizePhoneInput(phone: string): string {
  return phone
    .replace(/[\u00A0\s]+/g, ' ')
    .replace(/[–—]/g, '-')
    .trim()
    .slice(0, 25);
}

export function isValidPhoneInput(phone: string): boolean {
  const cleaned = normalizePhoneInput(phone);
  const digitsOnly = cleaned.replace(/\D/g, '');
  return (
    cleaned.length >= 7 &&
    cleaned.length <= 25 &&
    digitsOnly.length >= 8 &&
    PHONE_PATTERN.test(cleaned)
  );
}

/** Public listener for admin-configured registration link, button text, and bubble settings */
export function subscribeAppConfig(onData: (config: AppConfigData) => void): () => void {
  const docPath = 'app_config/main';
  return onSnapshot(
    doc(db, 'app_config', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_APP_CONFIG);
        return;
      }
      const d = snap.data();
      const rawRegUrl =
        typeof d.registrationUrl === 'string' ? d.registrationUrl.trim() : '';
      const cleanedRegUrl =
        rawRegUrl &&
        HTTP_URL_PATTERN.test(rawRegUrl) &&
        !LEGACY_DEFAULT_REGISTRATION_URLS.has(rawRegUrl.toLowerCase())
          ? rawRegUrl
          : '';
      onData({
        registrationUrl: cleanedRegUrl,
        withdrawButtonText:
          typeof d.withdrawButtonText === 'string' && d.withdrawButtonText.trim()
            ? d.withdrawButtonText
            : DEFAULT_APP_CONFIG.withdrawButtonText,
        depositButtonText:
          typeof d.depositButtonText === 'string' && d.depositButtonText.trim()
            ? d.depositButtonText
            : DEFAULT_APP_CONFIG.depositButtonText,
        depositButtonUrl: typeof d.depositButtonUrl === 'string' ? d.depositButtonUrl : '',
        secondaryButtonText: typeof d.secondaryButtonText === 'string' ? d.secondaryButtonText : '',
        secondaryButtonUrl: typeof d.secondaryButtonUrl === 'string' ? d.secondaryButtonUrl : '',
        withdrawThreshold:
          typeof d.withdrawThreshold === 'number' && d.withdrawThreshold >= 3000
            ? d.withdrawThreshold
            : DEFAULT_APP_CONFIG.withdrawThreshold,
        bubbleTitle:
          typeof d.bubbleTitle === 'string' &&
          d.bubbleTitle.trim() &&
          !/2[.,]?000/.test(d.bubbleTitle)
            ? d.bubbleTitle
            : DEFAULT_APP_CONFIG.bubbleTitle,
        bubbleMessage:
          typeof d.bubbleMessage === 'string' && d.bubbleMessage.trim()
            ? d.bubbleMessage
            : DEFAULT_APP_CONFIG.bubbleMessage,
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
        updatedAt: d.updatedAt ? timestampToMs(d.updatedAt) : undefined,
      });
    },
    (error) => {
      console.warn('App config listener error:', error);
      onData(DEFAULT_APP_CONFIG);
    }
  );
}

/** Public listener for active admin broadcast notifications */
export function subscribeActiveNotifications(
  onData: (items: BroadcastNotificationRecord[]) => void
): () => void {
  const colPath = 'notifications';
  const q = query(collection(db, colPath), where('active', '==', true), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: BroadcastNotificationRecord[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            notificationId: String(d.notificationId || docSnap.id),
            title: String(d.title || ''),
            body: String(d.body || ''),
            type: (['promo', 'withdraw', 'bonus', 'alert'].includes(d.type)
              ? d.type
              : 'promo') as NotificationType,
            actionLabel: String(d.actionLabel || ''),
            actionUrl: String(d.actionUrl || ''),
            active: Boolean(d.active),
            createdBy: String(d.createdBy || ''),
            createdAtMs: timestampToMs(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      console.warn('Active notifications listener error:', error);
    }
  );
}

/** Creates initial online session doc for live presence in Admin Panel */
export async function createOnlineSession(params: {
  sessionId: string;
  playerTag: string;
  balance: number;
  highestBalance: number;
  hasReachedGoal: boolean;
  registeredPhone: boolean;
  device: string;
}): Promise<void> {
  const docPath = `online_sessions/${params.sessionId}`;
  try {
    await setDoc(doc(db, 'online_sessions', params.sessionId), {
      sessionId: params.sessionId.slice(0, 128),
      playerTag: params.playerTag.trim().slice(0, 40) || 'Jogador',
      balance: Math.max(0, Math.min(100000000, Number(params.balance.toFixed(2)))),
      highestBalance: Math.max(0, Math.min(100000000, Number(params.highestBalance.toFixed(2)))),
      hasReachedGoal: Boolean(params.hasReachedGoal),
      registeredPhone: Boolean(params.registeredPhone),
      status: 'online',
      device: params.device.trim().slice(0, 40) || 'Web',
      createdAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking for gameplay if session already exists; fall back to heartbeat update
    try {
      await updateOnlineSession(params.sessionId, {
        balance: params.balance,
        highestBalance: params.highestBalance,
        hasReachedGoal: params.hasReachedGoal,
        registeredPhone: params.registeredPhone,
        status: 'online',
      });
    } catch {
      console.warn('Session presence init skipped:', docPath, error);
    }
  }
}

/** Updates existing online session heartbeat (only allowed mutable fields) */
export async function updateOnlineSession(
  sessionId: string,
  patch: {
    balance: number;
    highestBalance: number;
    hasReachedGoal: boolean;
    registeredPhone: boolean;
    status: 'online' | 'offline';
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'online_sessions', sessionId), {
      balance: Math.max(0, Math.min(100000000, Number(patch.balance.toFixed(2)))),
      highestBalance: Math.max(0, Math.min(100000000, Number(patch.highestBalance.toFixed(2)))),
      hasReachedGoal: Boolean(patch.hasReachedGoal),
      registeredPhone: Boolean(patch.registeredPhone),
      status: patch.status,
      lastSeenAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Session heartbeat update skipped:', error);
  }
}

/** Guarda o contacto de quem autorizou ser contactado */
export async function submitPhoneRegistration(params: {
  sessionId: string;
  phone: string;
  balanceAtRegistration: number;
  device: string;
}): Promise<string> {
  const cleanedPhone = normalizePhoneInput(params.phone);
  if (!isValidPhoneInput(cleanedPhone)) {
    throw new Error('Por favor, insira um número de telefone válido.');
  }

  const rawSessionId = (params.sessionId || '').trim().slice(0, 128);
  const safeSessionId =
    rawSessionId.length >= 4 && SAFE_ID_PATTERN.test(rawSessionId)
      ? rawSessionId
      : generateSafeId('sess');
  const safeBalance = Number.isFinite(params.balanceAtRegistration)
    ? Math.max(0, Math.min(100000000, Number(params.balanceAtRegistration.toFixed(2))))
    : 0;
  const safeDevice = (params.device || '').trim().slice(0, 40) || 'Web';

  const registrationId = generateSafeId('reg');
  const docPath = `registrations/${registrationId}`;

  try {
    await setDoc(doc(db, 'registrations', registrationId), {
      registrationId,
      sessionId: safeSessionId,
      phone: cleanedPhone,
      balanceAtRegistration: safeBalance,
      status: 'new',
      source: 'withdraw_bubble',
      device: safeDevice,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  // Also mark session as registered
  void updateOnlineSession(safeSessionId, {
    balance: safeBalance,
    highestBalance: safeBalance,
    hasReachedGoal: safeBalance >= DEFAULT_APP_CONFIG.withdrawThreshold,
    registeredPhone: true,
    status: 'online',
  });

  return registrationId;
}

/* ==================== ADMIN-ONLY FIRESTORE OPERATIONS ==================== */

export async function saveAppConfig(
  config: Omit<AppConfigData, 'updatedBy' | 'updatedAt'>,
  adminUid: string
): Promise<void> {
  const rawRegUrl = config.registrationUrl.trim();
  const safeRegUrl = rawRegUrl ? sanitizeUrl(rawRegUrl) : '';
  if (rawRegUrl && (!safeRegUrl || !HTTP_URL_PATTERN.test(safeRegUrl))) {
    throw new Error('O link de registo deve começar com https:// ou http://');
  }

  const safeDepositUrl = config.depositButtonUrl.trim()
    ? sanitizeUrl(config.depositButtonUrl)
    : '';
  const safeSecondaryUrl = config.secondaryButtonUrl.trim()
    ? sanitizeUrl(config.secondaryButtonUrl)
    : '';

  const threshold = Math.max(3000, Math.min(1000000, Number(config.withdrawThreshold) || 3000));
  const docPath = 'app_config/main';

  try {
    await setDoc(doc(db, 'app_config', 'main'), {
      registrationUrl: safeRegUrl,
      withdrawButtonText:
        config.withdrawButtonText.trim().slice(0, 80) || DEFAULT_APP_CONFIG.withdrawButtonText,
      depositButtonText:
        config.depositButtonText.trim().slice(0, 40) || DEFAULT_APP_CONFIG.depositButtonText,
      depositButtonUrl: safeDepositUrl,
      secondaryButtonText: config.secondaryButtonText.trim().slice(0, 80),
      secondaryButtonUrl: safeSecondaryUrl,
      withdrawThreshold: threshold,
      bubbleTitle: config.bubbleTitle.trim().slice(0, 120) || DEFAULT_APP_CONFIG.bubbleTitle,
      bubbleMessage: config.bubbleMessage.trim().slice(0, 500) || DEFAULT_APP_CONFIG.bubbleMessage,
      updatedBy: adminUid.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export function subscribeAdminOnlineSessions(
  onData: (sessions: OnlineSessionRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const colPath = 'online_sessions';
  const q = query(collection(db, colPath), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: OnlineSessionRecord[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            sessionId: String(d.sessionId || docSnap.id),
            playerTag: String(d.playerTag || 'Jogador'),
            balance: Number(d.balance || 0),
            highestBalance: Number(d.highestBalance || 0),
            hasReachedGoal: Boolean(d.hasReachedGoal),
            registeredPhone: Boolean(d.registeredPhone),
            status: d.status === 'offline' ? ('offline' as const) : ('online' as const),
            device: String(d.device || 'Web'),
            createdAtMs: timestampToMs(d.createdAt),
            lastSeenAtMs: timestampToMs(d.lastSeenAt),
          };
        })
        .sort((a, b) => b.lastSeenAtMs - a.lastSeenAtMs);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export function subscribeAdminRegistrations(
  onData: (regs: RegistrationRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const colPath = 'registrations';
  const q = query(collection(db, colPath), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: RegistrationRecord[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            registrationId: String(d.registrationId || docSnap.id),
            sessionId: String(d.sessionId || ''),
            phone: String(d.phone || ''),
            balanceAtRegistration: Number(d.balanceAtRegistration || 0),
            status: (['new', 'contacted', 'converted'].includes(d.status)
              ? d.status
              : 'new') as RegistrationStatus,
            source: d.source === 'manual' ? ('manual' as const) : ('withdraw_bubble' as const),
            device: String(d.device || 'Web'),
            createdAtMs: timestampToMs(d.createdAt),
            updatedAtMs: timestampToMs(d.updatedAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function updateRegistrationStatus(
  registrationId: string,
  status: RegistrationStatus
): Promise<void> {
  const docPath = `registrations/${registrationId}`;
  try {
    await updateDoc(doc(db, 'registrations', registrationId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteRegistration(registrationId: string): Promise<void> {
  const docPath = `registrations/${registrationId}`;
  try {
    await deleteDoc(doc(db, 'registrations', registrationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export function subscribeAdminNotifications(
  onData: (items: BroadcastNotificationRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const colPath = 'notifications';
  const q = query(collection(db, colPath), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: BroadcastNotificationRecord[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            notificationId: String(d.notificationId || docSnap.id),
            title: String(d.title || ''),
            body: String(d.body || ''),
            type: (['promo', 'withdraw', 'bonus', 'alert'].includes(d.type)
              ? d.type
              : 'promo') as NotificationType,
            actionLabel: String(d.actionLabel || ''),
            actionUrl: String(d.actionUrl || ''),
            active: Boolean(d.active),
            createdBy: String(d.createdBy || ''),
            createdAtMs: timestampToMs(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function createBroadcastNotification(
  payload: {
    title: string;
    body: string;
    type: NotificationType;
    actionLabel: string;
    actionUrl: string;
  },
  adminUid: string
): Promise<string> {
  const title = payload.title.trim().slice(0, 120);
  const body = payload.body.trim().slice(0, 500);
  if (!title || !body) {
    throw new Error('Título e mensagem da notificação são obrigatórios.');
  }

  const safeActionUrl = payload.actionUrl.trim() ? sanitizeUrl(payload.actionUrl) : '';
  const notificationId = generateSafeId('notif');
  const docPath = `notifications/${notificationId}`;

  try {
    await setDoc(doc(db, 'notifications', notificationId), {
      notificationId,
      title,
      body,
      type: payload.type,
      actionLabel: payload.actionLabel.trim().slice(0, 60),
      actionUrl: safeActionUrl,
      active: true,
      createdBy: adminUid.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return notificationId;
}

export async function toggleNotificationActive(
  notificationId: string,
  active: boolean
): Promise<void> {
  const docPath = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      active,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteBroadcastNotification(notificationId: string): Promise<void> {
  const docPath = `notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

function hashTokenToSubscriberId(token: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < token.length; i += 1) {
    const ch = token.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(36);
  const part2 = (h2 >>> 0).toString(36);
  return `fcm_${part1}_${part2}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

/** Registers or refreshes a browser FCM push token in Firestore */
export async function savePushSubscriberToken(params: {
  token: string;
  sessionId: string;
  device: string;
}): Promise<void> {
  const cleanedToken = params.token.trim().slice(0, 512);
  if (cleanedToken.length < 20) return;

  const subscriberId = hashTokenToSubscriberId(cleanedToken);
  const rawSessionId = (params.sessionId || '').trim().slice(0, 128);
  const safeSessionId =
    rawSessionId.length >= 4 && SAFE_ID_PATTERN.test(rawSessionId)
      ? rawSessionId
      : generateSafeId('sess');
  const safeDevice = (params.device || '').trim().slice(0, 40) || 'Web';

  try {
    await setDoc(doc(db, 'push_subscribers', subscriberId), {
      subscriberId,
      sessionId: safeSessionId,
      token: cleanedToken,
      device: safeDevice,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    try {
      await updateDoc(doc(db, 'push_subscribers', subscriberId), {
        sessionId: safeSessionId,
        token: cleanedToken,
        device: safeDevice,
        active: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Push subscriber update skipped:', err);
    }
  }
}

export function subscribeAdminPushSubscribers(
  onData: (items: PushSubscriberRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const colPath = 'push_subscribers';
  const q = query(collection(db, colPath), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: PushSubscriberRecord[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            subscriberId: String(d.subscriberId || docSnap.id),
            sessionId: String(d.sessionId || ''),
            token: String(d.token || ''),
            device: String(d.device || 'Web'),
            active: Boolean(d.active),
            createdAtMs: timestampToMs(d.createdAt),
            updatedAtMs: timestampToMs(d.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}
