/**
 * "Are you sure?" dialog in the app's own look (not the phone's system dialog),
 * the same on Android, iOS and the web preview.
 *
 *   confirmAction({ title: t('…'), yes: t('…'), no: t('…'), onYes: () => endTrip() });
 *
 * Put <ConfirmHost /> once near the root of the app; it shows whatever was asked last.
 */
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { colors, shadowStrong, weight } from './theme';
import { BigButton } from './ui';

export interface ConfirmOptions {
  title: string;
  /** Optional second line under the title. */
  message?: string;
  yes: string;
  no: string;
  /** 'danger' for actions that end or remove something. */
  tone?: 'primary' | 'danger';
  onYes: () => void;
}

let show: ((options: ConfirmOptions) => void) | null = null;

export function confirmAction(options: ConfirmOptions): void {
  if (show) show(options);
  else options.onYes(); // no host mounted (should not happen): don't block the action
}

export function ConfirmHost() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);

  useEffect(() => {
    show = setOptions;
    return () => {
      show = null;
    };
  }, []);

  const close = () => setOptions(null);

  return (
    <Modal visible={options !== null} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(25,27,25,0.45)', justifyContent: 'center', padding: 24 }} onPress={close}>
        {options && (
          <Pressable
            onPress={() => undefined}
            accessibilityRole="alert"
            style={[{ backgroundColor: colors.card, borderRadius: 20, padding: 20, gap: 20, width: '100%', maxWidth: 400, alignSelf: 'center' }, shadowStrong]}
          >
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 19, fontWeight: weight.semibold, color: colors.text, lineHeight: 26 }}>{options.title}</Text>
              {options.message ? <Text style={{ fontSize: 15, color: colors.muted, lineHeight: 22 }}>{options.message}</Text> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <BigButton variant="secondary" label={options.no} onPress={close} style={{ flex: 1, minHeight: 48 }} />
              <BigButton
                variant={options.tone === 'danger' ? 'danger' : 'primary'}
                label={options.yes}
                onPress={() => {
                  const run = options.onYes;
                  close();
                  run();
                }}
                style={{ flex: 1, minHeight: 48 }}
              />
            </View>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}
