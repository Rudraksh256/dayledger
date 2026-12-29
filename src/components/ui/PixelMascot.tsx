import React from 'react';

interface PixelMascotProps {
  size?: number;
  framed?: boolean;
  dimmed?: boolean;
  variant?: 'ledger' | 'spark' | 'shield';
  className?: string;
}

/**
 * Hand-crafted 16x16 crispEdges pixel mascot rendered strictly with <rect>.
 * Uses 3-tone shading (body, light, shade) + 1px #09090b outline + ground shadow bar.
 */
export const PixelMascot: React.FC<PixelMascotProps> = ({
  size = 36,
  framed = true,
  dimmed = false,
  variant = 'ledger',
  className = '',
}) => {
  const palette =
    variant === 'spark'
      ? { body: '#58b4ff', light: '#cceaff', shade: '#2474c4' }
      : variant === 'shield'
      ? { body: '#7ee766', light: '#d6ffc8', shade: '#39a326' }
      : { body: '#a98bff', light: '#e1d6ff', shade: '#6844cc' };

  const svgSize = framed ? Math.round(size * 0.62) : size;

  const svg = (
    <svg
      width={svgSize}
      height={svgSize}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* 1px dark silhouette outline */}
      <rect x="4" y="2" width="8" height="1" fill="#09090b" />
      <rect x="3" y="3" width="10" height="1" fill="#09090b" />
      <rect x="2" y="4" width="12" height="8" fill="#09090b" />
      <rect x="3" y="12" width="10" height="1" fill="#09090b" />
      <rect x="4" y="13" width="8" height="1" fill="#09090b" />

      {/* Main body fill */}
      <rect x="4" y="3" width="8" height="10" fill={palette.body} />
      <rect x="3" y="4" width="10" height="8" fill={palette.body} />

      {/* Upper-left highlight + specular glint */}
      <rect x="4" y="3" width="5" height="2" fill={palette.light} />
      <rect x="3" y="4" width="2" height="3" fill={palette.light} />
      <rect x="4" y="4" width="1" height="1" fill="#ffffff" />

      {/* Right-edge and bottom shadow */}
      <rect x="11" y="4" width="2" height="8" fill={palette.shade} />
      <rect x="4" y="11" width="8" height="2" fill={palette.shade} />

      {/* Minimal dark pixel eyes + tiny mouth */}
      <rect x="5" y="7" width="1" height="2" fill="#09090b" />
      <rect x="10" y="7" width="1" height="2" fill="#09090b" />
      <rect x="5" y="7" width="1" height="1" fill="#ffffff" fillOpacity="0.85" />
      <rect x="10" y="7" width="1" height="1" fill="#ffffff" fillOpacity="0.85" />
      <rect x="7" y="9" width="2" height="1" fill="#09090b" />

      {/* Ground shadow bar */}
      <rect x="4" y="15" width="8" height="1" fill="rgba(9, 9, 11, 0.55)" />
    </svg>
  );

  if (!framed) return svg;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 hover:-translate-y-0.5 ${
        dimmed ? 'opacity-35 grayscale' : ''
      } ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: 'var(--mascot-frame-bg)',
        border: '1px solid var(--mascot-frame-border)',
        boxShadow: 'var(--mascot-frame-shadow)',
      }}
    >
      {svg}
    </span>
  );
};
