/** Admin login: phone -> SMS code -> signed in (only accounts with the ADMIN role). */
import { type FormEvent, useEffect, useState } from 'react';
import { ApiError } from '@autoride/api-client';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, ErrorBox } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/format';

export function LoginPage() {
  const { t } = useTranslation();
  const { status, signIn } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // When a new code may be asked for (the server allows one every 30 s per number).
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (resendAt <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [resendAt, now]);
  const waitSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  if (status === 'signedIn') return <Navigate to="/" replace />;

  /** Ask for a code. If one was sent moments ago, that code still works: go straight to entering it. */
  async function sendCode() {
    try {
      const res = await api.auth.requestOtp(phone);
      setResendAt(Date.now() + res.resendAfterSeconds * 1000);
      setNow(Date.now());
      setNotice(null);
      setStep('code');
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'OTP_RESEND_TOO_SOON') {
        const wait = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds ?? 30;
        setResendAt(Date.now() + wait * 1000);
        setNow(Date.now());
        setNotice(t('adminApp.codeAlreadySent'));
        setStep('code');
        return;
      }
      throw err;
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (step === 'phone') {
        await sendCode();
      } else {
        const res = await api.auth.verifyOtp(phone, code, 'ADMIN', 'Admin panel');
        signIn(res.user);
        navigate('/');
      }
    } catch (err: unknown) {
      setError(errorMessage(t, err));
    } finally {
      setLoading(false);
    }
  }

  const input = 'w-full rounded-lg border border-slate-200 px-4 py-3 text-base outline-none focus:border-brand disabled:bg-slate-50 disabled:text-slate-500';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-8">
          <img src="/logo.svg" alt="" className="h-11 w-11 rounded-xl" />
          <h1 className="mt-5 text-2xl font-medium tracking-tight">{t('adminApp.loginTitle')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('adminApp.loginHint')}</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm text-slate-600">
            {t('auth.enterPhone')}
            <input
              className={input}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="98XXXXXXXX"
              maxLength={10}
              disabled={step === 'code'}
              autoFocus
            />
          </label>

          {step === 'code' && (
            <label className="flex flex-col gap-1.5 text-sm text-slate-600">
              {t('auth.enterOtp', { phone })}
              <input
                className={`${input} text-center tracking-[0.4em] text-lg`}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                maxLength={6}
                autoFocus
              />
            </label>
          )}

          {notice && !error && <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">{notice}</p>}
          {error && <ErrorBox>{error}</ErrorBox>}

          <Button type="submit" loading={loading} disabled={step === 'phone' ? phone.length !== 10 : code.length !== 6} className="py-3">
            {step === 'phone' ? t('auth.sendOtp') : t('auth.verify')}
          </Button>

          {step === 'code' && (
            <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="ghost" onClick={() => { setStep('phone'); setCode(''); setError(null); setNotice(null); }}>
                {t('driverApp.changeNumber')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={waitSeconds > 0 || loading}
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  sendCode()
                    .catch((err: unknown) => setError(errorMessage(t, err)))
                    .finally(() => setLoading(false));
                }}
              >
                {waitSeconds > 0 ? t('auth.resendIn', { seconds: waitSeconds }) : t('auth.resend')}
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
