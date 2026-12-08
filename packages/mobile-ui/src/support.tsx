/**
 * "Report a problem" (both apps).
 *   <ReportSheet visible categories={PASSENGER_COMPLAINT_CATEGORIES} busy error onSubmit onClose />
 *   <TicketCard ticket={…} />                      one of my reports, with the admin's reply
 * The app does the API call; this only draws the UI.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COMPLAINT_LIMITS, type ComplaintCategory, type ComplaintView } from '@autoride/types';
import { Chip } from './design';
import { nepalDateTime } from './history';
import { colors, shadowStrong } from './theme';
import { Banner, BigButton, Icon, TextField } from './ui';

export function ReportSheet(props: {
  visible: boolean;
  categories: readonly ComplaintCategory[];
  busy?: boolean;
  error?: string | null;
  /** set after a successful send: the sheet shows a thank-you instead of the form */
  sent?: boolean;
  onSubmit: (input: { category: ComplaintCategory; description: string }) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<ComplaintCategory | null>(null);
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (props.visible) {
      setCategory(null);
      setDescription('');
    }
  }, [props.visible]);

  const canSend = category !== null && description.trim().length >= COMPLAINT_LIMITS.descriptionMin;

  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={props.onClose} accessibilityLabel={t('safety.close')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <SafeAreaView edges={['bottom']} style={[{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 12, maxHeight: '90%' }, shadowStrong]}>
          <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
          <Text style={{ fontSize: 20, fontWeight: '600', color: colors.text }}>{t('support.reportTitle')}</Text>

          {props.sent ? (
            <>
              <Banner kind="success">{t('support.sent')}</Banner>
              <BigButton label={t('safety.close')} onPress={props.onClose} />
            </>
          ) : (
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
              <Text style={{ fontSize: 14, color: colors.muted }}>{t('support.reportHint')}</Text>
              <View style={{ gap: 8 }}>
                {props.categories.map((code) => {
                  const on = category === code;
                  return (
                    <Pressable
                      key={code}
                      onPress={() => setCategory(code)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        minHeight: 50,
                        paddingHorizontal: 14,
                        borderRadius: 14,
                        borderWidth: 2,
                        borderColor: on ? colors.primary : colors.border,
                        backgroundColor: on ? colors.primaryLight : colors.white,
                      }}
                    >
                      <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={on ? colors.primary : colors.subtle} />
                      <Text style={{ flex: 1, fontSize: 16, fontWeight: '500', color: colors.text }}>{t(`support.categories.${code}`)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextField
                label={t('support.describe')}
                placeholder={t('support.describePlaceholder')}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                maxLength={COMPLAINT_LIMITS.descriptionMax}
                style={{ minHeight: 84, textAlignVertical: 'top' }}
              />
              {props.error ? <Banner kind="error">{props.error}</Banner> : null}
              <BigButton
                icon="send"
                label={t('support.send')}
                disabled={!canSend}
                loading={props.busy}
                onPress={() => category && props.onSubmit({ category, description: description.trim() })}
              />
              <BigButton variant="secondary" label={t('safety.close')} onPress={props.onClose} />
            </ScrollView>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const STATUS_TONE = { OPEN: 'yellow', IN_REVIEW: 'blue', RESOLVED: 'green', DISMISSED: 'neutral' } as const;

/** One of my reports: what I said, and the admin's reply (if any). */
export function TicketCard({ ticket }: { ticket: ComplaintView }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ne';
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '500', color: colors.muted }}>{nepalDateTime(ticket.createdAt, lang)}</Text>
        <Chip label={t(`support.status.${ticket.status}`)} tone={STATUS_TONE[ticket.status]} />
      </View>
      <Text style={{ fontSize: 16, fontWeight: '500', color: colors.text }}>{t(`support.categories.${ticket.category}`)}</Text>
      <Text style={{ fontSize: 14, color: colors.text }}>{ticket.description}</Text>
      {ticket.reply ? (
        <View style={{ backgroundColor: colors.primaryLight, borderRadius: 14, padding: 12, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="headset" size={16} color={colors.primaryDark} />
            <Text style={{ fontSize: 13, fontWeight: '500', color: colors.primaryDark }}>{t('support.reply')}</Text>
            {ticket.repliedAt ? <Text style={{ fontSize: 12, color: colors.primaryDark, marginLeft: 'auto' }}>{nepalDateTime(ticket.repliedAt, lang)}</Text> : null}
          </View>
          <Text style={{ fontSize: 15, color: colors.text }}>{ticket.reply}</Text>
        </View>
      ) : ticket.status !== 'DISMISSED' ? (
        <Text style={{ fontSize: 13, color: colors.muted }}>{t('support.noReplyYet')}</Text>
      ) : null}
    </View>
  );
}
