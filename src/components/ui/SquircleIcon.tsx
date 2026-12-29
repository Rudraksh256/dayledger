import React from 'react';

export const PASTEL_PALETTE = {
  slate: '#d4d8e8',
  blue: '#7aa2ff',
  orange: '#ff844b',
  lime: '#9be564',
  rose: '#ff7b89',
  sky: '#6bc5f8',
  violet: '#b98eff',
  magenta: '#e67af5',
  gold: '#f7c948',
  mint: '#5ee2a0',
} as const;

interface SquircleIconProps {
  color: string;
  size?: 'sm' | 'md';
  children: React.ReactNode;
}

export const SquircleIcon: React.FC<SquircleIconProps> = ({ color, size = 'sm', children }) => {
  const cls =
    size === 'md'
      ? 'h-6 w-6 rounded-[7px] [&>svg]:h-3.5 [&>svg]:w-3.5'
      : 'h-5 w-5 rounded-[6px] [&>svg]:h-3 [&>svg]:w-3';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center text-[#0a0a0a] ${cls}`}
      style={{ backgroundColor: color }}
    >
      {children}
    </span>
  );
};
