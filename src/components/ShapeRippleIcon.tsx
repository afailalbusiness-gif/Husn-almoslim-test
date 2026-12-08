import React from 'react';
import { Heart, Moon, Sun } from 'lucide-react';

interface ShapeRippleProps {
  kind: 'heart' | 'sun' | 'moon';
  active?: boolean;
  className?: string;
  strokeWidth?: number;
}

export const ShapeRippleIcon: React.FC<ShapeRippleProps> = ({
  kind,
  active = true,
  className = 'w-4 h-4',
  strokeWidth = 2,
}) => {
  const Icon = kind === 'heart' ? Heart : kind === 'sun' ? Sun : Moon;
  const fillProp = kind === 'heart' && active ? 'currentColor' : 'none';

  return (
    <span className="relative inline-flex items-center justify-center">
      {active && (
        <>
          <span className="shape-ripple flex items-center justify-center" aria-hidden="true">
            <Icon className={className} strokeWidth={strokeWidth} fill={fillProp} />
          </span>
          <span className="shape-ripple-delayed flex items-center justify-center" aria-hidden="true">
            <Icon className={className} strokeWidth={strokeWidth} fill={fillProp} />
          </span>
        </>
      )}
      <Icon
        className={`relative z-10 ${className} ${active ? 'breathing-active' : ''}`}
        strokeWidth={strokeWidth}
        fill={fillProp}
      />
    </span>
  );
};
