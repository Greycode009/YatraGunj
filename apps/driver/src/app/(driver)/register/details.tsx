/** Registration step 1: name, license number, citizenship number. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Banner, BigButton, errorMessage, Loading, Screen, TextField } from '@autoride/mobile-ui';
import { api } from '@/lib/api';
import { queryKeys, useDriverMe } from '@/lib/queries';

export default function DetailsScreen() {
  const me = useDriverMe();
  if (!me.data) return <Loading />;
  // Render the form only once data is loaded, so initial values are filled in.
  return <DetailsForm initial={{ name: me.data.name ?? '', license: me.data.licenseNumber ?? '', citizenship: me.data.citizenshipNumber ?? '' }} />;
}

function DetailsForm({ initial }: { initial: { name: string; license: string; citizenship: string } }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial.name);
  const [license, setLicense] = useState(initial.license);
  const [citizenship, setCitizenship] = useState(initial.citizenship);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      api.drivers.updateMe({
        name: name.trim(),
        licenseNumber: license.trim(),
        ...(citizenship.trim() ? { citizenshipNumber: citizenship.trim() } : {}),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.driverMe, updated);
      router.back();
    },
    onError: (err) => setError(errorMessage(t, err)),
  });

  const valid = name.trim().length >= 2 && license.trim().length >= 5;

  return (
    <Screen>
      <TextField label={t('driverApp.register.fullName')} value={name} onChangeText={setName} autoCapitalize="words" />
      <TextField label={t('driverApp.register.licenseNumber')} value={license} onChangeText={setLicense} autoCapitalize="characters" />
      <TextField
        label={t('driverApp.register.citizenshipNumber')}
        value={citizenship}
        onChangeText={setCitizenship}
        keyboardType="numbers-and-punctuation"
      />
      {error && <Banner kind="error">{error}</Banner>}
      <BigButton label={t('driverApp.register.save')} onPress={() => save.mutate()} loading={save.isPending} disabled={!valid} />
    </Screen>
  );
}
