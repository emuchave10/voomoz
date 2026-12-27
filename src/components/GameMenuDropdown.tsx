import React from 'react';
import {
  History,
  Music,
  Bell,
  UserCircle2,
  Volume2,
} from 'lucide-react';
import { AvatarOption, PlayerAvatar } from './PlayerAvatar';
import { ActiveMenuModal } from './GameMenuModals';

interface GameMenuDropdownProps {
  open: boolean;
  onClose: () => void;
  playerId: string;
  userAvatar: AvatarOption;
  soundEnabled: boolean;
  musicEnabled: boolean;
  animationEnabled: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onToggleAnimation: () => void;
  onOpenModal: (modal: ActiveMenuModal) => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  onGoHome?: () => void;
}

/** 3-blade airplane propeller outline icon used for "Animação" in Game VooMoz */
const PropellerMenuIcon: React.FC<{ className?: string }> = ({ className = 'w-[19px] h-[19px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="2.1" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M12 9.9C11.1 6.7 11.3 3.2 12 3.2C12.7 3.2 12.9 6.7 12 9.9Z"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <path
      d="M10.1 13.1C7.0 14.3 4.1 16.0 4.5 16.6C4.9 17.2 8.2 15.9 10.7 13.8Z"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
    <path
      d="M13.9 13.1C17.0 14.3 19.9 16.0 19.5 16.6C19.1 17.2 15.8 15.9 13.3 13.8Z"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
  </svg>
);

/** Banknote outline icon used for "Limites De Jogo" in Screenshot 2 */
const BanknoteMenuIcon: React.FC<{ className?: string }> = ({ className = 'w-[19px] h-[19px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2.5" y="6" width="19" height="12" rx="1.8" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="5.8" cy="12" r="0.9" fill="currentColor" />
    <circle cx="18.2" cy="12" r="0.9" fill="currentColor" />
  </svg>
);

/** Rolled scroll/document outline icon used for "Regras De Jogo" in Screenshot 2 */
const RulesScrollMenuIcon: React.FC<{ className?: string }> = ({ className = 'w-[19px] h-[19px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M6 4.5H16.5C17.6 4.5 18.5 5.4 18.5 6.5V8H16V17.5C16 18.88 14.88 20 13.5 20H5.5C4.4 20 3.5 19.1 3.5 18V16.5H6V4.5Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M8.5 8.5H13.5M8.5 11.5H13.5M8.5 14.5H12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const GameToggle: React.FC<{
  checked: boolean;
  label: string;
  onToggle: () => void;
}> = ({ checked, label, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onToggle}
    className="relative w-[38px] h-[20px] rounded-full bg-[#121314] border border-[#242629] transition-colors cursor-pointer shrink-0 flex items-center"
  >
    <span
      className={`block w-[15px] h-[15px] rounded-full transition-transform duration-150 ${
        checked
          ? 'translate-x-[19px] bg-[#a8abb2]'
          : 'translate-x-[2px] bg-[#36383d]'
      }`}
    />
  </button>
);

export const GameMenuDropdown: React.FC<GameMenuDropdownProps> = ({
  open,
  onClose,
  playerId,
  userAvatar,
  soundEnabled,
  musicEnabled,
  animationEnabled,
  onToggleSound,
  onToggleMusic,
  onToggleAnimation,
  onOpenModal,
  onOpenNotifications,
  unreadNotificationsCount,
}) => {
  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="menu"
        aria-label="Menu do jogo"
        className="fixed sm:absolute right-2 sm:right-0 top-[92px] sm:top-full sm:mt-1 w-[312px] sm:w-[328px] max-w-[calc(100vw-16px)] rounded-[10px] bg-[#1b1c1d] border border-[#2a2b2e] shadow-[0_20px_50px_rgba(0,0,0,0.94)] overflow-hidden z-50 select-none"
      >
        {/* Top Profile Header matching Screenshot_20261208-093103_ab1aaec3.jpg */}
        <div className="px-3.5 py-2.5 bg-[#26282b] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlayerAvatar
              avatarId={userAvatar.id}
              initials={userAvatar.initials}
              bg={userAvatar.bg}
              size="md"
              className="w-[40px] h-[40px] ring-1 ring-[#3d4047]"
            />
            <span className="font-['Roboto',sans-serif] text-[15.5px] font-bold text-white tracking-tight truncate">
              {playerId}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenModal('AVATAR')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#3a3c42] bg-[#1f2023] hover:bg-[#2a2c31] text-[#7c7f87] hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <UserCircle2 className="w-[21px] h-[21px] text-[#7c7f87] stroke-[1.4] shrink-0" />
            <span className="text-[11.5px] leading-[1.12] font-normal text-left">
              Mudar
              <br />
              Avatar
            </span>
          </button>
        </div>

        {/* 3 Toggle Rows: Som, Música, Animação */}
        <div className="divide-y divide-[#121314] bg-[#1b1c1d]">
          <div className="h-[44px] px-4 flex items-center justify-between">
            <span className="flex items-center gap-3 text-[14.5px] font-['Roboto',sans-serif] text-white font-normal">
              <Volume2 className="w-[19px] h-[19px] text-[#7c7f87] stroke-[1.5] shrink-0" />
              Som
            </span>
            <GameToggle
              checked={soundEnabled}
              label="Ativar ou desativar som"
              onToggle={onToggleSound}
            />
          </div>

          <div className="h-[44px] px-4 flex items-center justify-between">
            <span className="flex items-center gap-3 text-[14.5px] font-['Roboto',sans-serif] text-white font-normal">
              <Music className="w-[19px] h-[19px] text-[#7c7f87] stroke-[1.5] shrink-0" />
              Música
            </span>
            <GameToggle
              checked={musicEnabled}
              label="Ativar ou desativar música"
              onToggle={onToggleMusic}
            />
          </div>

          <div className="h-[44px] px-4 flex items-center justify-between">
            <span className="flex items-center gap-3 text-[14.5px] font-['Roboto',sans-serif] text-white font-normal">
              <PropellerMenuIcon className="w-[19px] h-[19px] text-[#7c7f87] shrink-0" />
              Animação
            </span>
            <GameToggle
              checked={animationEnabled}
              label="Ativar ou desativar animação"
              onToggle={onToggleAnimation}
            />
          </div>
        </div>

        {/* Thick Dark Separator Bar */}
        <div className="h-[10px] bg-[#121314]" />

        {/* Exact 6 Menu Items from Screenshot_20261208-093103_ab1aaec3.jpg */}
        <div className="divide-y divide-[#121314] bg-[#1b1c1d]">
          <button
            type="button"
            role="menuitem"
            onClick={onOpenNotifications}
            className="w-full h-[44px] px-4 hover:bg-[#222428] transition-colors flex items-center gap-3 text-left text-[14.5px] text-white cursor-pointer"
          >
            <Bell className="w-[19px] h-[19px] text-[#7c7f87] stroke-[1.5] shrink-0" />
            <span className="truncate">Notificações</span>
            {Boolean(unreadNotificationsCount) && (
              <span className="ml-auto text-[12px] font-bold text-[#ffb238]">{unreadNotificationsCount}</span>
            )}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => onOpenModal('MY_HISTORY')}
            className="w-full h-[44px] px-4 hover:bg-[#222428] transition-colors flex items-center gap-3 text-left text-[14.5px] font-['Roboto',sans-serif] text-white font-normal cursor-pointer"
          >
            <History className="w-[19px] h-[19px] text-[#7c7f87] stroke-[1.5] shrink-0" />
            <span className="truncate">Meu Histórico De Apostas</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => onOpenModal('LIMITS')}
            className="w-full h-[44px] px-4 hover:bg-[#222428] transition-colors flex items-center gap-3 text-left text-[14.5px] font-['Roboto',sans-serif] text-white font-normal cursor-pointer"
          >
            <BanknoteMenuIcon className="w-[19px] h-[19px] text-[#7c7f87] shrink-0" />
            <span className="truncate">Limites De Jogo</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => onOpenModal('HOW_TO_PLAY')}
            className="w-full h-[44px] px-4 hover:bg-[#222428] transition-colors flex items-center gap-3 text-left text-[14.5px] font-['Roboto',sans-serif] text-white font-normal cursor-pointer"
          >
            <span className="w-[18px] h-[18px] rounded-full bg-[#36383d] text-[#b4b7be] flex items-center justify-center text-[12px] font-bold shrink-0">
              ?
            </span>
            <span className="truncate">Como Jogar</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => onOpenModal('RULES')}
            className="w-full h-[44px] px-4 hover:bg-[#222428] transition-colors flex items-center gap-3 text-left text-[14.5px] font-['Roboto',sans-serif] text-white font-normal cursor-pointer"
          >
            <RulesScrollMenuIcon className="w-[19px] h-[19px] text-[#7c7f87] shrink-0" />
            <span className="truncate">Regras De Jogo</span>
          </button>
        </div>
      </div>
    </>
  );
};
