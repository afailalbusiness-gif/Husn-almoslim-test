import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { motion } from 'motion/react';
import {
  BatteryCharging,
  BellRing,
  Check,
  Layers,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';

export interface NativePermissionsStatus {
  overlay: boolean;
  notifications: boolean;
  exactAlarm: boolean;
  battery: boolean;
  fullScreenIntent: boolean;
  accessibility: boolean;
  isMiui: boolean;
}

interface PermissionsModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onComplete: () => void;
}

interface PermissionCopy {
  title: string;
  subtitle: string;
  activateBtn: string;
  activatedBtn: string;
  startAppBtn: string;
  alarmsTitle: string;
  alarmsDesc: string;
  overlayTitle: string;
  overlayDesc: string;
  batteryTitle: string;
  batteryDesc: string;
  lockscreenTitle: string;
  lockscreenDesc: string;
  lockscreenMiuiDesc: string;
  miuiManageBtn: string;
}

const PERMISSION_COPY: Record<LanguageCode, PermissionCopy> = {
  ar: {
    title: 'تهيئة صلاحيات التذكير والمسبحة',
    subtitle: 'فعّل الأذونات الأساسية لضمان عمل المسبحة العائمة وتذكيرات الأذكار بدقة فوق جميع التطبيقات.',
    activateBtn: 'تفعيل',
    activatedBtn: 'مُفعّل ✓',
    startAppBtn: 'ابدأ استخدام التطبيق',
    alarmsTitle: 'الإشعارات والمنبهات الدقيقة',
    alarmsDesc: 'إطلاق تذكيرات الأذكار والسنن الرواتب في مواعيدها.',
    overlayTitle: 'الظهور فوق التطبيقات للمسبحة والبطاقات العائمة',
    overlayDesc: 'إظهار المسبحة الدائرية وبطاقات التذكير الزجاجية فوق أي تطبيق تتصفحه.',
    batteryTitle: 'العمل في الخلفية بدون قيود البطارية',
    batteryDesc: 'منع النظام من إيقاف خدمة التذكير التلقائية أثناء توفير الطاقة.',
    lockscreenTitle: 'الظهور فوق شاشة القفل وإيقاظ الشاشة',
    lockscreenDesc: 'السماح بإظهار المسبحة وبطاقات الأذكار وإضاءة الشاشة عند قفل الهاتف.',
    lockscreenMiuiDesc: 'على شاومي/MIUI: فعّل «العرض على شاشة القفل» و«النوافذ المنبثقة في الخلفية».',
    miuiManageBtn: 'إعدادات شاومي',
  },
  en: {
    title: 'Setup Reminder & Tasbih Permissions',
    subtitle: 'Enable core permissions so the floating tasbih and dhikr pop-up cards work reliably over all apps.',
    activateBtn: 'Enable',
    activatedBtn: 'Enabled ✓',
    startAppBtn: 'Start Using App',
    alarmsTitle: 'Notifications & Exact Alarms',
    alarmsDesc: 'Deliver dhikr and Sunnah Rawatib reminders at their scheduled times.',
    overlayTitle: 'Display Over Apps for Tasbih & Floating Cards',
    overlayDesc: 'Show the floating tasbih orb and glass dhikr cards above any app.',
    batteryTitle: 'Unrestricted Background Activity',
    batteryDesc: 'Prevent battery optimization from pausing scheduled dhikr reminders.',
    lockscreenTitle: 'Lockscreen Display & Full-Screen Alerts',
    lockscreenDesc: 'Allow interactive tasbih and dhikr reminders to appear and wake the lockscreen.',
    lockscreenMiuiDesc: 'On Xiaomi/MIUI: enable "Show on Lock screen" & "Background pop-up windows".',
    miuiManageBtn: 'MIUI Settings',
  },
  fr: {
    title: 'Configuration des autorisations',
    subtitle: 'Activez les autorisations essentielles pour afficher le tasbih flottant et les rappels par-dessus vos applications.',
    activateBtn: 'Activer',
    activatedBtn: 'Activé ✓',
    startAppBtn: "Commencer à utiliser l'application",
    alarmsTitle: 'Notifications et alarmes exactes',
    alarmsDesc: 'Déclencher les rappels de dhikr et de Sunna Rawatib à leurs heures prévues.',
    overlayTitle: 'Superposition pour le tasbih et les cartes flottantes',
    overlayDesc: 'Afficher le tasbih flottant et les cartes de rappel au-dessus des autres applications.',
    batteryTitle: 'Fonctionnement en arrière-plan sans restriction',
    batteryDesc: "Éviter que l'économie d'énergie n'interrompe les rappels.",
    lockscreenTitle: 'Affichage sur écran verrouillé et réveil',
    lockscreenDesc: "Permettre au tasbih et aux rappels de s'afficher au-dessus de l'écran verrouillé.",
    lockscreenMiuiDesc: 'Sur Xiaomi/MIUI : activez « Afficher sur écran verrouillé » et fenêtres en arrière-plan.',
    miuiManageBtn: 'Réglages MIUI',
  },
  es: {
    title: 'Configurar permisos de recordatorio',
    subtitle: 'Activa los permisos esenciales para que el tasbih flotante y las tarjetas funcionen sobre otras aplicaciones.',
    activateBtn: 'Activar',
    activatedBtn: 'Activado ✓',
    startAppBtn: 'Comenzar a usar la aplicación',
    alarmsTitle: 'Notificaciones y alarmas exactas',
    alarmsDesc: 'Enviar recordatorios de dhikr y Sunnah Rawatib en sus horarios programados.',
    overlayTitle: 'Mostrar sobre otras aplicaciones',
    overlayDesc: 'Mostrar el tasbih flotante y las tarjetas de dhikr sobre cualquier app.',
    batteryTitle: 'Actividad en segundo plano sin restricciones',
    batteryDesc: 'Evitar que el ahorro de batería detenga los recordatorios programados.',
    lockscreenTitle: 'Pantalla de bloqueo y alerta completa',
    lockscreenDesc: 'Permitir mostrar el tasbih y despertar la pantalla con los recordatorios.',
    lockscreenMiuiDesc: 'En Xiaomi/MIUI: activa «Mostrar en pantalla de bloqueo» y ventanas emergentes.',
    miuiManageBtn: 'Ajustes MIUI',
  },
  tr: {
    title: 'Hatırlatıcı ve Tesbih İzinleri',
    subtitle: 'Yüzen tesbihin ve zikir kartlarının tüm uygulamaların üzerinde sorunsuz çalışması için temel izinleri etkinleştirin.',
    activateBtn: 'Etkinleştir',
    activatedBtn: 'Etkin ✓',
    startAppBtn: 'Uygulamayı Kullanmaya Başla',
    alarmsTitle: 'Bildirimler ve Tam Zamanlı Alarmlar',
    alarmsDesc: 'Zikir ve sünnet-i revâtib hatırlatıcılarını planlanan vakitlerinde iletin.',
    overlayTitle: 'Diğer Uygulamaların Üzerinde Gösterme',
    overlayDesc: 'Yüzen tesbihi ve cam zikir kartlarını diğer uygulamaların üzerinde gösterin.',
    batteryTitle: 'Pil Kısıtlaması Olmadan Arka Planda Çalışma',
    batteryDesc: 'Pil tasarrufunun zamanlanmış zikir hatırlatıcılarını durdurmasını önleyin.',
    lockscreenTitle: 'Kilit Ekranında Gösterme ve Uyandırma',
    lockscreenDesc: 'Tesbih ve zikir kartlarının kilit ekranı üzerinde görünmesine izin verin.',
    lockscreenMiuiDesc: 'Xiaomi/MIUI cihazlarda: "Kilit ekranında göster" ve arka plan pencerelerini açın.',
    miuiManageBtn: 'MIUI Ayarları',
  },
  ur: {
    title: 'تسبیح اور یاددہانی کی اجازتیں',
    subtitle: 'دیگر ایپس کے اوپر فلوٹنگ تسبیح اور ذکر کارڈز کے درست کام کرنے کے لیے بنیادی اجازتیں فعال کریں۔',
    activateBtn: 'فعال کریں',
    activatedBtn: 'فعال ✓',
    startAppBtn: 'ایپ کا استعمال شروع کریں',
    alarmsTitle: 'اطلاعات اور درست الارم',
    alarmsDesc: 'اذکار اور سننِ رواتب کی یاددہانیاں ان کے مقررہ اوقات پر بھیجیں۔',
    overlayTitle: 'دیگر ایپس کے اوپر ظاہر ہونے کی اجازت',
    overlayDesc: 'کسی بھی ایپ کے اوپر فلوٹنگ تسبیح اور ذکر کارڈز دکھائیں۔',
    batteryTitle: 'بیٹری پابندیوں کے بغیر پس منظر میں کام',
    batteryDesc: 'بیٹری سیونگ موڈ کو خودکار یاددہانی روکنے سے بچائیں۔',
    lockscreenTitle: 'لاک اسکرین پر ظہور اور اسکرین روشن کرنا',
    lockscreenDesc: 'فون لاک ہونے پر تسبیح اور اذکار کارڈ دکھانے کی اجازت دیں۔',
    lockscreenMiuiDesc: 'Xiaomi/MIUI پر: لاک اسکرین پر دکھائیں اور بیک گراؤنڈ پاپ اپ فعال کریں۔',
    miuiManageBtn: 'MIUI ترتیبات',
  },
  id: {
    title: 'Pengaturan Izin Pengingat & Tasbih',
    subtitle: 'Aktifkan izin inti agar tasbih mengambang dan kartu pengingat dzikir tampil akurat di atas semua aplikasi.',
    activateBtn: 'Aktifkan',
    activatedBtn: 'Aktif ✓',
    startAppBtn: 'Mulai Gunakan Aplikasi',
    alarmsTitle: 'Notifikasi & Alarm Tepat Waktu',
    alarmsDesc: 'Kirim pengingat dzikir dan Sunnah Rawatib sesuai jadwal waktunya.',
    overlayTitle: 'Tampil di Atas Aplikasi Lain',
    overlayDesc: 'Tampilkan tasbih mengambang dan kartu dzikir di atas aplikasi apa pun.',
    batteryTitle: 'Berjalan di Latar Belakang Tanpa Batasan Baterai',
    batteryDesc: 'Cegah penghemat baterai menghentikan jadwal pengingat otomatis.',
    lockscreenTitle: 'Tampil di Layar Kunci & Nyalakan Layar',
    lockscreenDesc: 'Izinkan tasbih dan pengingat dzikir tampil serta menyalakan layar kunci.',
    lockscreenMiuiDesc: 'Di Xiaomi/MIUI: aktifkan "Tampil di layar kunci" & jendela pop-up latar belakang.',
    miuiManageBtn: 'Setelan MIUI',
  },
};

export function readNativePermissionsStatus(): NativePermissionsStatus {
  const fallback: NativePermissionsStatus = {
    overlay: true,
    notifications: true,
    exactAlarm: true,
    battery: true,
    fullScreenIntent: true,
    accessibility: false,
    isMiui: false,
  };
  if (typeof window === 'undefined') return fallback;
  const bridge = (window as any).HisnNative;
  if (!bridge || typeof bridge.checkPermissionsStatus !== 'function') {
    return fallback;
  }
  try {
    const raw = bridge.checkPermissionsStatus();
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return {
      overlay: Boolean(parsed?.overlay),
      notifications: Boolean(parsed?.notifications),
      exactAlarm: Boolean(parsed?.exactAlarm),
      battery: Boolean(parsed?.battery),
      fullScreenIntent: parsed?.fullScreenIntent === undefined ? true : Boolean(parsed.fullScreenIntent),
      accessibility: Boolean(parsed?.accessibility),
      isMiui: Boolean(parsed?.isMiui),
    };
  } catch {
    return fallback;
  }
}

export const PermissionsModal: React.FC<PermissionsModalProps> = ({
  isOpen,
  language,
  onComplete,
}) => {
  const isRtl = isRtlLanguage(language);
  const copy = PERMISSION_COPY[language] || PERMISSION_COPY.ar;
  const [status, setStatus] = useState<NativePermissionsStatus>(() => readNativePermissionsStatus());

  useBodyScrollLock(isOpen);
  useBackCloseHandler(isOpen, onComplete);

  const refreshStatus = useCallback(() => {
    setStatus(readNativePermissionsStatus());
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshStatus();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshStatus();
      }
    };
    const onFocus = () => refreshStatus();
    const onNativeChange = () => refreshStatus();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('hisn-permissions-changed', onNativeChange);

    let active = true;
    let appStateHandle: { remove: () => Promise<void> } | null = null;
    void Promise.resolve(
      CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive && active) {
          refreshStatus();
        }
      })
    )
      .then((h) => {
        if (!active) void h.remove();
        else appStateHandle = h;
      })
      .catch(() => {});

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('hisn-permissions-changed', onNativeChange);
      if (appStateHandle) {
        void appStateHandle.remove();
      }
    };
  }, [isOpen, refreshStatus]);

  if (!isOpen || typeof document === 'undefined') return null;

  const bridge = (window as any).HisnNative;
  const alarmsEnabled = status.notifications && status.exactAlarm;

  const cards = [
    {
      id: 'alarms',
      title: copy.alarmsTitle,
      desc: copy.alarmsDesc,
      enabled: alarmsEnabled,
      icon: <BellRing className="w-5 h-5" />,
      onActivate: () => {
        bridge?.requestExactAlarm?.();
        window.setTimeout(refreshStatus, 450);
      },
    },
    {
      id: 'overlay',
      title: copy.overlayTitle,
      desc: copy.overlayDesc,
      enabled: status.overlay,
      icon: <Layers className="w-5 h-5" />,
      onActivate: () => {
        bridge?.openOverlaySettings?.();
        window.setTimeout(refreshStatus, 450);
      },
    },
    {
      id: 'battery',
      title: copy.batteryTitle,
      desc: copy.batteryDesc,
      enabled: status.battery,
      icon: <BatteryCharging className="w-5 h-5" />,
      onActivate: () => {
        bridge?.openBatterySettings?.();
        window.setTimeout(refreshStatus, 450);
      },
    },
    {
      id: 'lockscreen',
      title: copy.lockscreenTitle,
      desc: status.isMiui ? `${copy.lockscreenDesc} ${copy.lockscreenMiuiDesc}` : copy.lockscreenDesc,
      enabled: status.fullScreenIntent && !status.isMiui,
      buttonLabel: status.fullScreenIntent && status.isMiui ? copy.miuiManageBtn : undefined,
      icon: <Lock className="w-5 h-5" />,
      onActivate: () => {
        if (bridge?.openLockscreenSettings) {
          bridge.openLockscreenSettings();
        } else {
          bridge?.openAppSettings?.();
        }
        window.setTimeout(refreshStatus, 450);
      },
    },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[96] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <motion.div
        dir={isRtl ? 'rtl' : 'ltr'}
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-[94vw] max-w-lg max-h-[88dvh] flex flex-col overflow-hidden glass-strong rounded-3xl shadow-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface-strong)',
          borderColor: 'var(--border-luminous)',
          boxShadow:
            '0 24px 60px -12px rgba(0, 0, 0, 0.78), 0 0 36px -8px rgba(var(--accent-rgb), 0.32)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 pt-5 pb-4 border-b flex items-start gap-3 shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="w-11 h-11 rounded-2xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
              color: 'var(--accent-gold)',
            }}
          >
            <ShieldCheck className="w-6 h-6" />
          </span>
          <div className="min-w-0 flex-1 space-y-1 text-start">
            <h2
              className="text-base sm:text-lg font-bold leading-snug text-balance"
              style={{ color: 'var(--text-primary)' }}
            >
              {copy.title}
            </h2>
            <p
              className="text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {copy.subtitle}
            </p>
          </div>
        </div>

        {/* 3 Permission Cards */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-3">
          {cards.map((card) => (
            <div
              key={card.id}
              className="rounded-2xl p-3.5 sm:p-4 border flex items-center justify-between gap-3 transition-colors"
              style={{
                backgroundColor: card.enabled
                  ? 'var(--success-bg)'
                  : 'var(--bg-surface-card)',
                borderColor: card.enabled
                  ? 'var(--success-border)'
                  : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1 text-start">
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 mt-0.5"
                  style={{
                    backgroundColor: card.enabled
                      ? 'var(--success-bg)'
                      : 'rgba(var(--accent-rgb), 0.12)',
                    borderColor: card.enabled
                      ? 'var(--success-border)'
                      : 'var(--border-luminous)',
                    color: card.enabled ? 'var(--success-text)' : 'var(--accent)',
                  }}
                >
                  {card.enabled ? <Check className="w-5 h-5" /> : card.icon}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div
                    className="text-xs sm:text-sm font-bold leading-snug"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {card.title}
                  </div>
                  <p
                    className="text-[11px] sm:text-xs leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {card.desc}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={card.onActivate}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95 border"
                style={
                  card.enabled
                    ? {
                        backgroundColor: 'var(--success-bg)',
                        borderColor: 'var(--success-border)',
                        color: 'var(--success-text)',
                      }
                    : {
                        background:
                          'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                        borderColor: 'transparent',
                        color: 'var(--accent-contrast)',
                        boxShadow: '0 6px 18px -4px rgba(var(--accent-rgb), 0.45)',
                      }
                }
              >
                {card.buttonLabel
                  ? card.buttonLabel
                  : card.enabled
                  ? copy.activatedBtn
                  : copy.activateBtn}
              </button>
            </div>
          ))}
        </div>

        {/* Footer Primary CTA */}
        <div
          className="px-5 py-4 border-t shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface-strong)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onComplete}
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] shadow-xl"
            style={{
              background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
              color: 'var(--accent-contrast)',
              boxShadow: '0 10px 26px -6px rgba(var(--accent-rgb), 0.52)',
            }}
          >
            <span>{copy.startAppBtn}</span>
          </button>
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
