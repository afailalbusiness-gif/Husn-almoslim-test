import React, { useState } from 'react';
import { Award, Bell, BellRing, Clock, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import type {
  AbsoluteDhikrCategory,
  DailyTasbihLog,
  PopupAnimationOption,
  PopupStyleOption,
  ReminderFrequency,
  ReminderRule,
} from '../types/hisn';
import type { Translations } from '../data/i18n';

interface RemindMeViewProps {
  t: Translations;
  reminders: ReminderRule[];
  tasbihLog: DailyTasbihLog;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  onUpdatePopupSettings: (style: PopupStyleOption, anim: PopupAnimationOption) => void;
  permissionState: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  onAddReminder: (rule: Omit<ReminderRule, 'id'>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onTestPopup: (category?: AbsoluteDhikrCategory) => void;
}

const CATEGORY_LIST: AbsoluteDhikrCategory[] = [
  'baqiyat',
  'salawat',
  'istighfar',
  'hawqala',
  'jawami',
  'custom',
];

const POPUP_STYLES: { id: PopupStyleOption; labelKey: string }[] = [
  { id: 'dynamic-island', labelKey: 'dynamic-island' },
  { id: 'glass-card', labelKey: 'glass-card' },
  { id: 'side-ribbon', labelKey: 'side-ribbon' },
  { id: 'islamic-frame', labelKey: 'islamic-frame' },
  { id: 'floating-bubble', labelKey: 'floating-bubble' },
];

const POPUP_ANIMATIONS: { id: PopupAnimationOption; labelKey: string }[] = [
  { id: 'slide-top', labelKey: 'slide-top' },
  { id: 'glow-fade', labelKey: 'glow-fade' },
  { id: 'elastic-bounce', labelKey: 'elastic-bounce' },
  { id: 'center-expand', labelKey: 'center-expand' },
];

export const RemindMeView: React.FC<RemindMeViewProps> = ({
  t,
  reminders,
  tasbihLog,
  popupStyle,
  popupAnimation,
  onUpdatePopupSettings,
  permissionState,
  onRequestPermission,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onTestPopup,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<AbsoluteDhikrCategory>('baqiyat');
  const [customText, setCustomText] = useState('');
  const [frequency, setFrequency] = useState<ReminderFrequency>('1h');
  const [dailyTime, setDailyTime] = useState('06:30');

  const frequencyOptions: { id: ReminderFrequency; label: string }[] = [
    { id: '15m', label: t.freq15m },
    { id: '30m', label: t.freq30m },
    { id: '1h', label: t.freq1h },
    { id: 'daily', label: t.freqDaily },
  ];

  const getFrequencyLabel = (rule: ReminderRule) => {
    if (rule.frequency === '15m') return t.freq15m;
    if (rule.frequency === '30m') return t.freq30m;
    if (rule.frequency === '1h') return t.freq1h;
    return `${t.freqDaily} · ${rule.dailyTime}`;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customText.trim();
    if (selectedCategory === 'custom' && !cleaned) return;

    onAddReminder({
      enabled: true,
      category: selectedCategory,
      title: t.absoluteCategories[selectedCategory],
      dhikrText: selectedCategory === 'custom' ? cleaned : '',
      isRandom: selectedCategory !== 'custom',
      frequency,
      dailyTime,
    });

    setCustomText('');
    setSelectedCategory('baqiyat');
    setFrequency('1h');
    setIsAdding(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div
            className="relative w-14 h-14 rounded-2xl flex items-center justify-center border shrink-0 breathing-active"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--accent)',
            }}
          >
            <span className="ripple-ring" aria-hidden="true" />
            <BellRing className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {t.remindTitle}
            </h1>
            <p className="text-sm leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
              {t.remindSubtitle}
            </p>
            <p className="text-xs inline-flex items-center gap-1.5 pt-0.5" style={{ color: 'var(--accent)' }}>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t.absoluteFilterNote}</span>
            </p>
          </div>
        </div>

        {/* Interactive Test Pop-up Notification Button */}
        <button
          type="button"
          onClick={() => onTestPopup()}
          className="px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
            color: 'var(--accent-contrast)',
            boxShadow: '0 10px 26px -8px rgba(var(--accent-rgb), 0.55)',
          }}
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.testPopupButton}</span>
        </button>
      </section>

      {/* Pop-up Customization Studio */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.popupStudioTitle}
          </h2>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {t.popupStudioSubtitle}
          </p>
        </div>

        {/* 1. Pop-up Visual Styles */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            {t.popupStyleLabel}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {POPUP_STYLES.map((st) => {
              const active = popupStyle === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onUpdatePopupSettings(st.id, popupAnimation)}
                  className="p-3.5 rounded-2xl border text-xs font-medium text-start cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {t.popupStyles[st.id]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Entrance & Exit Animations */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            {t.popupAnimationStyleLabel}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {POPUP_ANIMATIONS.map((an) => {
              const active = popupAnimation === an.id;
              return (
                <button
                  key={an.id}
                  type="button"
                  onClick={() => onUpdatePopupSettings(popupStyle, an.id)}
                  className="p-3.5 rounded-2xl border text-xs font-medium text-start cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-gold)' : 'var(--text-primary)',
                  }}
                >
                  {t.popupAnimations[an.id]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Daily Notification Tasbih Log Card */}
      <section className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span
            className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
              color: 'var(--accent-gold)',
            }}
          >
            <Award className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {t.dailyTasbihTitle}
            </h2>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--accent)' }}>{tasbihLog.totalCount}</strong>{' '}
              {t.dailyTasbihCountLabel} ·{' '}
              <strong style={{ color: 'var(--accent-gold)' }}>{tasbihLog.completedSessions}</strong>{' '}
              {t.dailyTasbihSessionsLabel}
            </p>
          </div>
        </div>

        {/* Quick Test Category Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['baqiyat', 'salawat', 'istighfar', 'hawqala'] as AbsoluteDhikrCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onTestPopup(cat)}
              className="px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.absoluteCategories[cat]}
            </button>
          ))}
        </div>
      </section>

      {/* Browser Notifications Permission Row */}
      <section className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Bell className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {t.browserAlertsTitle}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {permissionState === 'granted'
                ? t.browserAlertsGranted
                : permissionState === 'denied'
                  ? t.browserAlertsDenied
                  : t.browserAlertsPrompt}
            </p>
          </div>
        </div>

        {permissionState !== 'granted' && permissionState !== 'unsupported' && (
          <button
            type="button"
            onClick={onRequestPermission}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            {t.enableAlertsButton}
          </button>
        )}
      </section>

      {/* Scheduled Reminders Header + Add Button */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.activeRemindersTitle}
        </h2>
        {!isAdding && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.addReminderButton}</span>
          </button>
        )}
      </div>

      {/* Add New Reminder Form */}
      {isAdding && (
        <form onSubmit={handleSave} className="glass-strong rounded-3xl p-5 sm:p-6 space-y-5">
          {/* Curated Absolute Dhikr Categories */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {t.dhikrCategoryLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CATEGORY_LIST.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className="p-3 rounded-2xl border text-xs sm:text-sm font-medium text-start cursor-pointer transition-all"
                    style={{
                      backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {t.absoluteCategories[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCategory === 'custom' && (
            <textarea
              rows={3}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder={t.reminderCustomPlaceholder}
              dir="rtl"
              className="w-full rounded-2xl border p-4 text-base font-amiri focus:outline-none focus:ring-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              required
            />
          )}

          {/* Frequency Selector */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {t.reminderFrequencyLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {frequencyOptions.map((opt) => {
                const active = frequency === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFrequency(opt.id)}
                    className="py-2.5 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-all"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {frequency === 'daily' && (
            <div className="flex items-center gap-3">
              <label
                htmlFor="daily-time-input"
                className="text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.dailyTimeLabel}:
              </label>
              <input
                id="daily-time-input"
                type="time"
                value={dailyTime}
                onChange={(e) => setDailyTime(e.target.value)}
                className="px-3 py-2 rounded-xl border text-sm tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-2.5 rounded-xl text-xs font-medium border cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.cancelLabel}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {t.saveReminder}
            </button>
          </div>
        </form>
      )}

      {/* Existing Reminder Rules List */}
      <div className="space-y-3">
        {reminders.map((rule) => (
          <div
            key={rule.id}
            className="glass-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--accent-gold)' }}>
                <Clock className="w-3.5 h-3.5" />
                <span>{getFrequencyLabel(rule)}</span>
                <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                  ·
                </span>
                <span style={{ color: 'var(--accent)' }}>
                  {t.absoluteCategories[rule.category || 'baqiyat']}
                </span>
              </div>
              <p
                dir="rtl"
                className={`text-sm sm:text-base font-medium leading-relaxed ${
                  rule.dhikrText ? 'font-amiri text-lg sm:text-xl' : ''
                }`}
                style={{ color: 'var(--text-primary)' }}
              >
                {rule.category === 'custom' && rule.dhikrText
                  ? rule.dhikrText
                  : t.absoluteCategories[rule.category || 'baqiyat']}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={rule.enabled}
                onClick={() => onToggleReminder(rule.id)}
                className="relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1"
                style={{
                  backgroundColor: rule.enabled ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                    rule.enabled
                      ? 'ltr:translate-x-5 rtl:-translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => onDeleteReminder(rule.id)}
                className="w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                aria-label={t.deleteLabel}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
