/**
 * SOS button + sheet (both apps).
 *   <SosButton onPress={() => setOpen(true)} />
 *   <SosSheet visible={open} forPassenger busy={…} result={…} onAlert={…} onClose={…} />
 * The sheet offers: call Police 100 (phone dialler), and alert AutoRide
 * (+ the passenger's emergency contact). The app does the API call.
 */
import { useTranslation } from 'react-i18next';
import { Linking, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { POLICE_PHONE, type SosResult } from '@autoride/types';
import { colors, shadow, shadowStrong } from './theme';
import { Banner, BigButton, Icon } from './ui';

export function SosButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('safety.sosTitle')}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          backgroundColor: colors.danger,
          borderRadius: 999,
          paddingHorizontal: 14,
          paddingVertical: 9,
          opacity: pressed ? 0.85 : 1,
        },
        shadow,
      ]}
    >
      <Icon name="shield-alert" size={18} color={colors.white} />
      <Text style={{ color: colors.white, fontWeight: '900', fontSize: 15 }}>{t('safety.sos')}</Text>
    </Pressable>
  );
}

export function SosSheet(props: {
  visible: boolean;
  /** passengers also alert their emergency contact */
  forPassenger: boolean;
  busy?: boolean;
  result: SosResult | null;
  error?: string | null;
  onAlert: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={props.onClose} accessibilityLabel={t('safety.close')} />
      <SafeAreaView edges={['bottom']} style={[{ backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 12 }, shadowStrong]}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="shield-alert" size={26} color={colors.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 21, fontWeight: '900', color: colors.text }}>{t('safety.sosTitle')}</Text>
            <Text style={{ fontSize: 14, color: colors.muted }}>{t('safety.sosHint')}</Text>
          </View>
        </View>

        <BigButton variant="danger" icon="phone" label={t('safety.callPolice')} onPress={() => void Linking.openURL(`tel:${POLICE_PHONE}`)} />

        {props.result ? (
          <View style={{ gap: 8 }}>
            <Banner kind="success">{t('safety.sent')}</Banner>
            {props.forPassenger &&
              (props.result.contactNotified ? <Banner kind="success">{t('safety.sentContact')}</Banner> : <Banner kind="info">{t('safety.noContact')}</Banner>)}
          </View>
        ) : (
          <BigButton
            variant="dark"
            icon="alarm-light"
            label={props.forPassenger ? t('safety.alertTeam') : t('safety.alertTeamRider')}
            loading={props.busy}
            onPress={props.onAlert}
          />
        )}

        {props.error ? <Banner kind="error">{props.error}</Banner> : null}
        <BigButton variant="secondary" label={t('safety.close')} onPress={props.onClose} />
      </SafeAreaView>
    </Modal>
  );
}
