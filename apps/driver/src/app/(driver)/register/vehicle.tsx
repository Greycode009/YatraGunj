/** Registration step 2: the auto — type, number plate, colour. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import type { VehicleType } from '@autoride/types';
import { Banner, BigButton, colors, errorMessage, Loading, Screen, sizes, TextField } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useDriverMe } from '@/lib/queries';

export default function VehicleScreen() {
  const me = useDriverMe();
  if (!me.data) return <Loading />;
  const v = me.data.vehicle;
  return <VehicleForm initial={{ type: v?.type ?? 'E_RICKSHAW', plate: v?.plateNumber ?? '', color: v?.color ?? '' }} />;
}

function VehicleForm({ initial }: { initial: { type: VehicleType; plate: string; color: string } }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [type, setType] = useState<VehicleType>(initial.type);
  const [plate, setPlate] = useState(initial.plate);
  const [color, setColor] = useState(initial.color);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => api.drivers.upsertVehicle({ type, plateNumber: plate, ...(color.trim() ? { color: color.trim() } : {}) }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.driverMe, updated);
      router.back();
    },
    onError: (err) => setError(errorMessage(t, err)),
  });

  const options: Array<{ value: VehicleType; label: string; icon: string }> = [
    { value: 'E_RICKSHAW', label: t('driverApp.register.eRickshaw'), icon: '⚡' },
    { value: 'AUTO_RICKSHAW', label: t('driverApp.register.autoRickshaw'), icon: '⛽' },
  ];

  return (
    <Screen>
      <Text style={{ fontSize: sizes.text, fontWeight: '600', color: colors.text }}>{t('driverApp.register.vehicleType')}</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {options.map((o) => {
          const selected = o.value === type;
          return (
            <Pressable
              key={o.value}
              onPress={() => setType(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={{
                flex: 1,
                minHeight: 96,
                borderRadius: sizes.radius,
                borderWidth: 3,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.successBg : colors.white,
                alignItems: 'center',
                justifyContent: 'center',
                padding: 10,
              }}
            >
              <Text style={{ fontSize: 30 }}>{o.icon}</Text>
              <Text style={{ fontSize: sizes.small, fontWeight: '700', textAlign: 'center', color: colors.text }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label={t('driverApp.register.plateNumber')}
        hint={t('driverApp.register.plateHint')}
        value={plate}
        onChangeText={setPlate}
        autoCapitalize="characters"
      />
      <TextField label={t('driverApp.register.color')} value={color} onChangeText={setColor} />

      {error && <Banner kind="error">{error}</Banner>}
      <BigButton label={t('driverApp.register.save')} onPress={() => save.mutate()} loading={save.isPending} disabled={plate.trim().length < 4} />
    </Screen>
  );
}
