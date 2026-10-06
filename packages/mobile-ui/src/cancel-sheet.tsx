/**
 * "Why are you cancelling?" — a bottom sheet with one big button per reason.
 *   <CancelSheet visible reasons={[{ code: 'changed_plans' }, …]} onConfirm={(code) => …} onClose={…} />
 * A reason can be disabled with a hint (e.g. "Passenger didn't come" — in 3:12).
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CancelReason } from '@autoride/types';
import { colors, shadowStrong } from './theme';
import { Banner, BigButton, Icon } from './ui';

export interface CancelOption {
  code: CancelReason;
  /** If set, the option is shown greyed out with this hint. */
  disabledHint?: string | null;
}

export function CancelSheet(props: {
  visible: boolean;
  reasons: CancelOption[];
  /** e.g. the late-cancel warning */
  warning?: string | null;
  error?: string | null;
  busy?: boolean;
  onConfirm: (reason: CancelReason) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<CancelReason | null>(null);

  useEffect(() => {
    if (props.visible) setPicked(null);
  }, [props.visible]);

  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={props.onClose} accessibilityLabel={t('cancel.keep')} />
      <SafeAreaView edges={['bottom']} style={[{ backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 12 }, shadowStrong]}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: colors.text }}>{t('cancel.title')}</Text>
        {props.warning ? <Banner kind="warning">{props.warning}</Banner> : null}

        <View style={{ gap: 8 }}>
          {props.reasons.map((r) => {
            const disabled = Boolean(r.disabledHint);
            const on = picked === r.code;
            return (
              <Pressable
                key={r.code}
                disabled={disabled}
                onPress={() => setPicked(r.code)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 54,
                  paddingHorizontal: 14,
                  borderRadius: 14,
                  borderWidth: 2,
                  borderColor: on ? colors.danger : colors.border,
                  backgroundColor: on ? colors.dangerBg : colors.white,
                  opacity: disabled ? 0.5 : 1,
                }}
              >
                <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={on ? colors.danger : colors.subtle} />
                <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: colors.text }}>{t(`cancel.reasons.${r.code}`)}</Text>
                {r.disabledHint ? <Text style={{ fontSize: 13, fontWeight: '800', color: colors.warning }}>{r.disabledHint}</Text> : null}
              </Pressable>
            );
          })}
        </View>

        {props.error ? <Banner kind="error">{props.error}</Banner> : null}
        <BigButton variant="danger" label={t('cancel.confirm')} disabled={!picked} loading={props.busy} onPress={() => picked && props.onConfirm(picked)} />
        <BigButton variant="secondary" label={t('cancel.keep')} onPress={props.onClose} />
      </SafeAreaView>
    </Modal>
  );
}
