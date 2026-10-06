/** Home screen while not yet approved: status, 3 steps with progress, and "Submit for review". */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import type { DriverMeView } from '@autoride/types';
import { Banner, BigButton, Card, colors, errorMessage, Icon, type IconName, PulseRing, shadow } from '@autoride/mobile-ui';
import { DriverHeader } from '@/components/driver-header';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queries';

export function RegistrationView({ driver }: { driver: DriverMeView }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => api.drivers.submit(),
    onSuccess: (updated) => queryClient.setQueryData(queryKeys.driverMe, updated),
    onError: (err) => setError(errorMessage(t, err)),
  });

  const { checklist, verificationStatus: status } = driver;
  const editable = status === 'PENDING_DOCUMENTS' || status === 'REJECTED';

  const steps: Array<{ label: string; done: boolean; href: Href; icon: IconName }> = [
    { label: t('driverApp.register.stepDetails'), done: checklist.hasName && checklist.hasLicenseNumber, href: '/register/details', icon: 'account-outline' },
    { label: t('driverApp.register.stepVehicle'), done: checklist.hasVehicle, href: '/register/vehicle', icon: 'rickshaw' },
    {
      label: t('driverApp.register.stepDocuments'),
      done: checklist.missingDocuments.length === 0 && checklist.rejectedDocuments.length === 0,
      href: '/register/documents',
      icon: 'file-document-outline',
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      <DriverHeader driver={driver} online={null} />

      <View style={{ paddingHorizontal: 16, gap: 14 }}>
        {status === 'PENDING_REVIEW' ? (
          <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
            <PulseRing size={52} color={colors.accent} icon="file-search-outline" />
            <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text }}>{t('driverApp.register.underReviewTitle')}</Text>
            <Text style={{ fontSize: 16, color: colors.muted, textAlign: 'center', lineHeight: 23 }}>{t('driverApp.register.underReview')}</Text>
          </Card>
        ) : status === 'SUSPENDED' ? (
          <Banner kind="error">
            {t('driverApp.register.suspendedTitle')}
            {driver.suspendedReason ? `: ${driver.suspendedReason}` : ''}
          </Banner>
        ) : (
          <>
            <Card>
              <Text style={{ fontSize: 21, fontWeight: '900', color: colors.text }}>{t('driverApp.register.title')}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {steps.map((s) => (
                  <View key={s.label} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: s.done ? colors.primary : colors.border }} />
                ))}
              </View>
              <Text style={{ fontSize: 14, color: colors.muted, fontWeight: '600' }}>
                {doneCount} / {steps.length} {t('driverApp.register.done')}
              </Text>
            </Card>

            {status === 'REJECTED' && (
              <Banner kind="error">
                {t('driverApp.register.rejectedTitle')}
                {driver.rejectionReason ? `\n${driver.rejectionReason}` : ''}
              </Banner>
            )}

            {steps.map((step) => (
              <Pressable key={step.label} onPress={() => router.push(step.href)} disabled={!editable}>
                {({ pressed }) => (
                  <View
                    style={[
                      { backgroundColor: colors.card, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.85 : 1 },
                      shadow,
                    ]}
                  >
                    <View style={{ width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: step.done ? colors.primaryLight : colors.background }}>
                      <Icon name={step.icon} size={26} color={step.done ? colors.primary : colors.muted} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{step.label}</Text>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: step.done ? colors.primary : colors.warning }}>
                        {step.done ? `✓ ${t('driverApp.register.done')}` : t('driverApp.register.todo')}
                      </Text>
                    </View>
                    <Icon name="chevron-right" size={28} color={colors.subtle} />
                  </View>
                )}
              </Pressable>
            ))}

            {error && <Banner kind="error">{error}</Banner>}

            <BigButton
              icon="send"
              label={t('driverApp.register.submit')}
              onPress={() => {
                setError(null);
                submit.mutate();
              }}
              loading={submit.isPending}
              disabled={!checklist.canSubmit}
            />
          </>
        )}
      </View>
    </View>
  );
}
