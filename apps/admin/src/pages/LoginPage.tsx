/** Admin login: phone -> SMS code -> signed in (only accounts with the ADMIN role). */
import { type FormEvent, useState } from 'react';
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

  if (status === 'signedIn') return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (step === 'phone') {
        await api.auth.requestOtp(phone);
        setStep('code');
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

  const input = 'w-full rounded-lg border border-slate-300 px-4 py-3 text-lg outline-none focus:border-brand';

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-dark p-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <img src="/logo.svg" alt="" className="mx-auto h-16 w-16 rounded-2xl shadow" />
          <h1 className="mt-2 text-2xl font-extrabold">{t('adminApp.loginTitle')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('adminApp.loginHint')}</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-semibold">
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
            <label className="flex flex-col gap-1 text-sm font-semibold">
              {t('auth.enterOtp', { phone })}
              <input
                className={`${input} text-center tracking-[0.5em]`}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                maxLength={6}
                autoFocus
              />
            </label>
          )}

          {error && <ErrorBox>{error}</ErrorBox>}

          <Button type="submit" loading={loading} disabled={step === 'phone' ? phone.length !== 10 : code.length !== 6} className="py-3">
            {step === 'phone' ? t('auth.sendOtp') : t('auth.verify')}
          </Button>

          {step === 'code' && (
            <Button type="button" variant="ghost" onClick={() => { setStep('phone'); setCode(''); setError(null); }}>
              {t('driverApp.changeNumber')}
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
