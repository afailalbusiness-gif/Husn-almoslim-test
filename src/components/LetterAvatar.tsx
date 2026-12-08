import React from 'react';

interface LetterAvatarProps {
  name: string;
  bgColor?: string;
  size?: string;
  className?: string;
}

const DEFAULT_COLORS = [
  'from-emerald-500 to-teal-700',
  'from-blue-600 to-indigo-800',
  'from-amber-500 to-orange-700',
  'from-violet-600 to-purple-800',
  'from-rose-500 to-pink-700',
  'from-cyan-600 to-blue-700',
];

export function getAvatarBgColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % DEFAULT_COLORS.length;
  return DEFAULT_COLORS[index] ?? DEFAULT_COLORS[0]!;
}

export const LetterAvatar: React.FC<LetterAvatarProps> = ({
  name,
  bgColor,
  size = 'w-10 h-10 text-base',
  className = '',
}) => {
  const initial = name ? name.trim().charAt(0).toUpperCase() : 'م';
  const gradient = bgColor || getAvatarBgColor(name || 'م');

  return (
    <div
      className={`rounded-full bg-gradient-to-br ${gradient} text-white font-bold flex items-center justify-center shrink-0 shadow-md ${size} ${className}`}
      aria-label={name}
    >
      {initial}
    </div>
  );
};
