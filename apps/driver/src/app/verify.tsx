/** Step 2 of login: type the 6-digit SMS code. (UI is shared with the rider app.) */
import { router, useLocalSearchParams } from 'expo-router';
import { OtpScreen } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function VerifyScreen() {
  const { signIn } = useAuth();
  const { phone = '' } = useLocalSearchParams<{ phone: string }>();

  return (
    <OtpScreen
      phone={phone}
      onVerify={async (code) => {
        const res = await api.auth.verifyOtp(phone, code, 'DRIVER');
        signIn(res.user);
        if (router.canDismiss()) router.dismissAll();
        router.replace('/home');
      }}
      onResend={() => api.auth.requestOtp(phone).then(() => undefined)}
      onChangeNumber={() => router.back()}
    />
  );
}
