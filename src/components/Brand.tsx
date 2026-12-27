import React from 'react';

export const BRAND_NAME = 'VooMoz';

export const BrandWordmark: React.FC<{ className?: string }> = ({ className = 'text-[20px]' }) => (
  <span
    className={`inline-flex items-center gap-1.5 font-display font-extrabold tracking-tight select-none ${className}`}
  >
    <img src="/icon.svg" alt="" aria-hidden="true" className="h-[1.25em] w-[1.25em]" />
    <span className="text-white">
      Voo<span className="text-[#ff2d55]">Moz</span>
    </span>
  </span>
);
