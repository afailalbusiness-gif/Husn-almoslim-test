import React, { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  getRedirectResult,
  reauthenticateWithPopup,
  reauthenticateWithRedirect,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, ExternalLink, LogIn } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

function buildReturnDeepLink(idToken?: string, accessToken?: string): string {
  const params = new URLSearchParams();
  if (idToken) params.set('idToken', idToken);
  if (accessToken) params.set('accessToken', accessToken);
  return `hisnmuslim://auth#${params.toString()}`;
}

export const NativeAuthRelay: React.FC = () => {
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [returnUrl, setReturnUrl] = useState<string | null>(null);

  const completeWithCredential = (idToken?: string, accessToken?: string) => {
    if (!idToken && !accessToken) {
      setError('تعذر استخراج رمز الدخول من حساب Google. يرجى المحاولة مرة أخرى.');
      setBusy(false);
      return;
    }
    const target = buildReturnDeepLink(idToken, accessToken);
    setReturnUrl(target);
    setBusy(false);
    window.location.href = target;
  };

  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result) {
          const cred = GoogleAuthProvider.credentialFromResult(result);
          completeWithCredential(cred?.idToken, cred?.accessToken);
          return;
        }
        setBusy(false);
      })
      .catch((err) => {
        if (!active) return;
        const msg = (err as { code?: string; message?: string })?.code || String(err);
        setError(`تعذر إتمام تسجيل الدخول (${msg})`);
        setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStartSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = auth.currentUser
        ? await reauthenticateWithPopup(auth.currentUser, googleProvider)
        : await signInWithPopup(auth, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      completeWithCredential(cred?.idToken, cred?.accessToken);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/web-storage-unsupported' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          if (auth.currentUser) {
            await reauthenticateWithRedirect(auth.currentUser, googleProvider);
          } else {
            await signInWithRedirect(auth, googleProvider);
          }
          return;
        } catch (redirectErr) {
          const rCode = (redirectErr as { code?: string })?.code || String(redirectErr);
          setError(`تعذر التحويل لتسجيل الدخول (${rCode})`);
        }
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('تم إغلاق نافذة Google قبل إتمام التسجيل. حاول مرة أخرى.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setError(
          `هذا النطاق (${host}) غير مضاف بعد في قائمة Authorized domains داخل Firebase Authentication.`
        );
        setReturnUrl(
          `hisnmuslim://auth#error=unauthorized_domain&domain=${encodeURIComponent(host)}`
        );
      } else {
        setError(`تعذر إتمام تسجيل الدخول (${code || String(err)})`);
      }
      setBusy(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] w-full flex items-center justify-center p-5"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="glass-strong rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-5 border" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="space-y-2">
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            تسجيل الدخول لساحة التحدي
          </h1>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            اختر حساب Google الخاص بك، وسيتم إرجاعك تلقائياً إلى تطبيق حِصْنُ الْمُسْلِمِ.
          </p>
        </div>

        {error && (
          <div
            className="text-xs px-3.5 py-2.5 rounded-xl border text-right leading-relaxed flex items-start gap-2"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger-border)',
              color: 'var(--danger-text)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1 break-words">{error}</div>
          </div>
        )}

        {returnUrl ? (
          <div className="space-y-3">
            <div
              className="text-xs px-3.5 py-2.5 rounded-xl border flex items-center justify-center gap-2"
              style={{
                backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                borderColor: 'rgba(var(--accent-rgb), 0.35)',
                color: 'var(--accent)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تم توثيق الحساب بنجاح، اضغط أدناه للعودة للتطبيق</span>
            </div>
            <a
              href={returnUrl}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>العودة إلى تطبيق حِصْنُ الْمُسْلِمِ</span>
            </a>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleStartSignIn}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
              boxShadow: '0 8px 24px -6px rgba(var(--accent-rgb), 0.5)',
            }}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{busy ? 'جاري فتح تسجيل الدخول...' : 'المتابعة بحساب Google'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
