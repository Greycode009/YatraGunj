/** First screen: send the user to login or home depending on saved login. */
import { Redirect } from 'expo-router';
import { Loading } from '@autoride/mobile-ui';
import { useAuth } from '@/lib/auth';

export default function Index() {
  const { status } = useAuth();
  if (status === 'loading') return <Loading />;
  return <Redirect href={status === 'signedIn' ? '/home' : '/login'} />;
}
