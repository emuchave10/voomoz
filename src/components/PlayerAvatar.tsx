import React, { useState } from 'react';

import realHuskyImg from '../assets/images/avatar_husky.jpg';
import realEagleImg from '../assets/images/avatar_eagle.jpg';
import realSportsCarImg from '../assets/images/avatar_sportscar.jpg';
import realOwlImg from '../assets/images/avatar_owl.jpg';
import realCatImg from '../assets/images/avatar_cat.jpg';
import realVintagePlaneImg from '../assets/images/avatar_vintage_plane.jpg';

export interface AvatarOption {
  id: string;
  label: string;
  initials: string;
  bg: string;
  imageSrc: string;
}

export const AVATAR_CATALOG: AvatarOption[] = [
  {
    id: 'svg-pilot',
    label: 'Avião Clássico',
    initials: 'AV',
    bg: '#991b1b',
    imageSrc: realVintagePlaneImg,
  },
  {
    id: 'svg-crown',
    label: 'Super Desportivo',
    initials: 'KR',
    bg: '#78350f',
    imageSrc: realSportsCarImg,
  },
  {
    id: 'svg-wolf',
    label: 'Husky Siberiano',
    initials: 'LB',
    bg: '#1e3a5f',
    imageSrc: realHuskyImg,
  },
  {
    id: 'svg-eagle',
    label: 'Águia Real',
    initials: 'AG',
    bg: '#14532d',
    imageSrc: realEagleImg,
  },
  {
    id: 'svg-diamond',
    label: 'Coruja Noturna',
    initials: 'DM',
    bg: '#312e81',
    imageSrc: realOwlImg,
  },
  {
    id: 'svg-sunset',
    label: 'Gato Dourado',
    initials: 'HZ',
    bg: '#7c2d12',
    imageSrc: realCatImg,
  },
];

const AVATAR_MAP: Record<string, AvatarOption> = Object.fromEntries(
  AVATAR_CATALOG.map((item) => [item.id, item])
);

interface PlayerAvatarProps {
  avatarId?: string;
  initials?: string;
  bg?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-[11px]',
  lg: 'w-10 h-10 text-xs',
  xl: 'w-12 h-12 text-sm',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatarId,
  initials = 'AV',
  bg = '#2563eb',
  size = 'sm',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const entry = (avatarId && AVATAR_MAP[avatarId]) || AVATAR_CATALOG[0];
  const sizeCls = SIZE_CLASSES[size];

  if (entry?.imageSrc && !imgFailed) {
    return (
      <span
        className={`relative inline-flex rounded-full overflow-hidden shrink-0 ring-1 ring-white/20 bg-[#14161b] ${sizeCls} ${className}`}
      >
        <img
          src={entry.imageSrc}
          alt={entry.label}
          referrerPolicy="no-referrer"
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center select-none pointer-events-none"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-bold text-white shrink-0 ring-1 ring-white/20 ${sizeCls} ${className}`}
      style={{ backgroundColor: entry?.bg || bg }}
    >
      {entry?.initials || initials}
    </span>
  );
};
