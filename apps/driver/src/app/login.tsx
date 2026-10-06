/** Step 1 of login: enter mobile number -> we send an SMS code. (UI is shared with the rider app.) */
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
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
        await api.auth.requestOtp(phone);
        router.push({ pathname: '/verify', params: { phone } });
      }}
      languageLabel={other === 'en' ? 'English' : 'नेपाली'}
      onToggleLanguage={() => void setLanguage(other)}
    />
  );
}
