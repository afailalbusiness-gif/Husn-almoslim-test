import React from 'react';
import { CheckCircle2, Headphones, Sparkles } from 'lucide-react';
import type { LanguageCode } from '../types/hisn';
import type { DhikrReciterId } from '../utils/arabicTtsFormatter';
import { getAudioUiLabels } from '../data/audioLabels';

interface ReciterSelectorProps {
  language: LanguageCode;
  selectedReciter: DhikrReciterId;
  onSelect: (reciterId: DhikrReciterId) => void;
  compact?: boolean;
}

export const ReciterSelector: React.FC<ReciterSelectorProps> = ({
  language,
  selectedReciter,
  onSelect,
}) => {
  const labels = getAudioUiLabels(language);

  const options: Array<{
    id: DhikrReciterId;
    name: string;
    desc: string;
    icon: React.ReactNode;
    fullWidth?: boolean;
  }> = [
    {
      id: 'duraihem',
      name: labels.duraihemName,
      desc: labels.duraihemDesc,
      icon: <Headphones className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'hulaiba',
      name: labels.hulaibaName,
      desc: labels.hulaibaDesc,
      icon: <Headphones className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'shuwaihi',
      name: labels.shuwaihiName,
      desc: labels.shuwaihiDesc,
      icon: <Headphones className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'abbad',
      name: labels.abbadName,
      desc: labels.abbadDesc,
      icon: <Headphones className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'ai',
      name: labels.aiName,
      desc: labels.aiDesc,
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
      fullWidth: true,
    },
  ];

  return (
    <div className="space-y-2">
      <div
        className="text-[11px] font-semibold"
        style={{ color: 'var(--text-secondary)' }}
      >
        {labels.chooseReciterTitle}
      </div>

      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
        {options.map((opt) => {
          const active = selectedReciter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              aria-pressed={active}
              className={`touch-pan-y select-none w-full min-h-[52px] rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-start cursor-pointer transition-colors ${
                opt.fullWidth ? 'min-[380px]:col-span-2' : ''
              }`}
              style={{
                backgroundColor: active
                  ? 'rgba(var(--accent-rgb), 0.14)'
                  : opt.id === 'ai'
                  ? 'rgba(var(--accent-gold-rgb), 0.05)'
                  : 'var(--bg-surface)',
                borderColor: active
                  ? 'var(--accent)'
                  : opt.id === 'ai'
                  ? 'rgba(var(--accent-gold-rgb), 0.35)'
                  : 'var(--border-subtle)',
                boxShadow: active
                  ? '0 0 14px -4px rgba(var(--accent-rgb), 0.35)'
                  : undefined,
              }}
            >
              <span
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  backgroundColor: active
                    ? 'rgba(var(--accent-rgb), 0.22)'
                    : 'rgba(var(--accent-gold-rgb), 0.14)',
                  color: active ? 'var(--accent)' : 'var(--accent-gold)',
                }}
              >
                {opt.icon}
              </span>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="text-xs font-bold leading-snug whitespace-normal break-words"
                    style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    {opt.name}
                  </span>
                  {active && (
                    <CheckCircle2
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--accent)' }}
                    />
                  )}
                </div>
                <p
                  className="text-[11px] leading-snug whitespace-normal break-words"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {opt.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
