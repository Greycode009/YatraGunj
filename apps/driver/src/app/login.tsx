/** Step 1 of login: enter mobile number -> we send an SMS code. (UI is shared with the rider app.) */
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@autoride/api-client';
import { PhoneLoginScreen } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { currentLanguage, setLanguage } from '@/lib/i18n';

export default function LoginScreen() {
  const { t } = useTranslation();
  const other = currentLanguage() === 'ne' ? 'en' : 'ne';

  return (
    <PhoneLoginScreen
      title={t('driverApp.loginTitle')}
      subtitle={t('driverApp.loginSubtitle')}
      onSendCode={async (phone) => {
        try {
          await api.auth.requestOtp(phone);
        } catch (err: unknown) {
          // A code went to this number moments ago and still works: go and type it.
          if (!(err instanceof ApiError && err.code === 'OTP_RESEND_TOO_SOON')) throw err;
        }
        router.push({ pathname: '/verify', params: { phone } });
      }}
      languageLabel={other === 'en' ? 'English' : 'नेपाली'}
      onToggleLanguage={() => void setLanguage(other)}
    />
  );
}
