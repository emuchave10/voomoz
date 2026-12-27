import React from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Gift,
  Info,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BroadcastNotificationRecord,
  NotificationType,
} from '../services/firestoreService';

interface LivePushBannerProps {
  notification: BroadcastNotificationRecord | null;
  onDismiss: () => void;
  onOpenPartner: () => void;
}

function getTypeStyles(type: NotificationType) {
  switch (type) {
    case 'bonus':
      return {
        accent: 'border-[#8b5cf6]/50 bg-[#171921]',
        bar: 'bg-[#8b5cf6]',
        iconBg: 'bg-[#8b5cf6]/15 text-[#c4b5fd]',
        badge: 'text-[#c4b5fd]',
        label: 'Bónus',
        Icon: Gift,
      };
    case 'alert':
      return {
        accent: 'border-[#e50539]/55 bg-[#171921]',
        bar: 'bg-[#e50539]',
        iconBg: 'bg-[#e50539]/15 text-[#ff5470]',
        badge: 'text-[#ff5470]',
        label: 'Aviso',
        Icon: AlertTriangle,
      };
    case 'promo':
    default:
      return {
        accent: 'border-[#3b82f6]/50 bg-[#171921]',
        bar: 'bg-[#3b82f6]',
        iconBg: 'bg-[#3b82f6]/15 text-[#93c5fd]',
        badge: 'text-[#93c5fd]',
        label: 'Publicidade',
        Icon: Info,
      };
  }
}

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `Há ${diffHour}h`;
  return `Há ${Math.floor(diffHour / 24)}d`;
}

export const LivePushBanner: React.FC<LivePushBannerProps> = ({
  notification,
  onDismiss,
  onOpenPartner,
}) => {
  if (!notification) return null;

  const style = getTypeStyles(notification.type);
  const Icon = style.Icon;

  return (
    <div className="fixed top-[84px] left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-20px)] max-w-[408px] pointer-events-auto">
      <div
        className={`relative rounded-2xl border ${style.accent} shadow-[0_18px_46px_rgba(0,0,0,0.82)] overflow-hidden`}
      >
        <div className={`h-[2px] w-full ${style.bar}`} />
        <div className="p-3.5 flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl ${style.iconBg} flex items-center justify-center shrink-0 mt-0.5`}
          >
            <Icon className="w-[18px] h-[18px]" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-[11px]">
              <span className={`font-bold uppercase tracking-wider ${style.badge}`}>
                {style.label}
              </span>
              <span className="text-[#788092]">• {formatRelativeTime(notification.createdAtMs)}</span>
            </div>

            <h4 className="mt-0.5 text-[13.5px] font-bold text-white leading-snug">
              {notification.title}
            </h4>
            <p className="mt-0.5 text-[12.5px] text-[#c2c8d6] leading-relaxed break-words">
              {notification.body}
            </p>

            {/* Publicidade: abre a janela com os avisos */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenPartner();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e50539] hover:bg-[#f21849] text-white text-[11.5px] font-bold transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 stroke-[2.2]" />
                <span>Casa parceira (+18)</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar notificação"
            className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#8e96a8] hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface NotificationInboxModalProps {
  open: boolean;
  onClose: () => void;
  notifications: BroadcastNotificationRecord[];
  browserPermission: NotificationPermission | 'unsupported';
  onRequestBrowserPermission: () => void;
  onOpenPartner: () => void;
}

export const NotificationInboxModal: React.FC<NotificationInboxModalProps> = ({
  open,
  onClose,
  notifications,
  browserPermission,
  onRequestBrowserPermission,
  onOpenPartner,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/78 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Centro de Notificações"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[400px] max-h-[82vh] rounded-2xl bg-[#15171f] border border-[#282c38] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 bg-[#1b1e28] border-b border-[#272b37] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#e50539]/15 text-[#ff4d6d] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14.5px] font-bold text-white leading-tight">Notificações</h3>
              <p className="text-[11px] text-[#8b93a5]">Avisos e publicidade (+18)</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar notificações"
            className="w-8 h-8 rounded-lg bg-[#242834] hover:bg-[#303546] flex items-center justify-center text-[#b0b7c7] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {browserPermission !== 'unsupported' && (
          <div className="px-4 py-3 bg-[#11131a] border-b border-[#222633] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className="w-4 h-4 text-[#e5a93c] shrink-0" />
              <span className="text-[12px] text-[#c7cddb] truncate">
                {browserPermission === 'granted'
                  ? 'Notificações ativas'
                  : browserPermission === 'denied'
                    ? 'Bloqueadas nas definições do navegador'
                    : 'Ativar notificações'}
              </span>
            </div>
            {browserPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestBrowserPermission}
                className="px-3 py-1 rounded-lg bg-[#e50539] hover:bg-[#f21849] text-white text-[11.5px] font-bold shrink-0 cursor-pointer"
              >
                Ativar
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-10 text-center">
              <Bell className="w-8 h-8 text-[#383e4d] mx-auto mb-2" />
              <p className="text-[13px] font-semibold text-[#9aa2b4]">Sem notificações</p>
              <p className="text-[11.5px] text-[#6d7588] mt-1">
                Os avisos aparecem aqui.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const style = getTypeStyles(item.type);
              const Icon = style.Icon;
              return (
                <div
                  key={item.notificationId}
                  className="rounded-xl bg-[#1a1d26] border border-[#272c38] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`inline-flex items-center gap-1 font-bold uppercase ${style.badge}`}>
                      <Icon className="w-3 h-3" />
                      {style.label}
                    </span>
                    <span className="text-[#788092]">{formatRelativeTime(item.createdAtMs)}</span>
                  </div>
                  <h4 className="text-[13.5px] font-bold text-white">{item.title}</h4>
                  <p className="text-[12.5px] text-[#b9c0cf] leading-relaxed">{item.body}</p>

                  {/* Publicidade: abre a janela com os avisos */}
                  <div className="pt-1.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPartner();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e50539] hover:bg-[#f21849] text-white text-[11.5px] font-bold transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 stroke-[2.2]" />
                      <span>Casa parceira (+18)</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
