/** Registration step 3: photograph each document. Shows each one's review status. */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';
import { type DocumentType, type DriverDocumentView, REQUIRED_DRIVER_DOCUMENTS } from '@autoride/types';
import { Banner, BigButton, Card, colors, errorMessage, Loading, Screen, sizes } from '@autoride/mobile-ui';
import { queryKeys, useDriverMe } from '@/lib/queries';
import { pickPhoto, type PhotoSource, uploadDocument } from '@/lib/upload';

/** Required documents first, then the optional driver photo. */
const DOCUMENTS: DocumentType[] = [...REQUIRED_DRIVER_DOCUMENTS, 'DRIVER_PHOTO'];

const STATUS_COLOR: Record<string, string> = {
  NOT_UPLOADED: colors.muted,
  PENDING: colors.warning,
  APPROVED: colors.primary,
  REJECTED: colors.danger,
};

export default function DocumentsScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const me = useDriverMe();
  const [uploading, setUploading] = useState<DocumentType | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!me.data) return <Loading />;
  const byType = new Map<DocumentType, DriverDocumentView>(me.data.documents.map((d) => [d.type, d]));

  async function handle(type: DocumentType, source: PhotoSource) {
    setError(null);
    try {
      const uri = await pickPhoto(source);
      if (!uri) return; // user cancelled
      setUploading(type);
      const updated = await uploadDocument(type, uri);
      queryClient.setQueryData(queryKeys.driverMe, updated);
    } catch (err: unknown) {
      setError(
        err instanceof Error && err.message === 'CAMERA_PERMISSION'
          ? t('driverApp.register.cameraNeeded')
          : errorMessage(t, err),
      );
    } finally {
      setUploading(null);
    }
  }

  return (
    <Screen>
      {error && <Banner kind="error">{error}</Banner>}

      {DOCUMENTS.map((type) => {
        const doc = byType.get(type);
        const status = doc?.status ?? 'NOT_UPLOADED';
        const isUploading = uploading === type;
        return (
          <Card key={type}>
            <Text style={{ fontSize: sizes.button, fontWeight: '700', color: colors.text }}>{t(`driver.documents.${type}`)}</Text>
            <Text style={{ fontSize: sizes.small, fontWeight: '700', color: STATUS_COLOR[status] }}>
              {t(`driverApp.docStatus.${status}`)}
            </Text>
            {status === 'REJECTED' && doc?.reviewNote ? <Banner kind="error">{doc.reviewNote}</Banner> : null}

            {isUploading ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: sizes.touch }}>
                <ActivityIndicator color={colors.primary} />
                <Text style={{ fontSize: sizes.text }}>{t('driverApp.register.uploading')}</Text>
              </View>
            ) : status !== 'APPROVED' ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <BigButton
                  style={{ flex: 1 }}
                  label={`📷 ${t('driverApp.register.takePhoto')}`}
                  onPress={() => void handle(type, 'camera')}
                  disabled={uploading !== null}
                />
                <BigButton
                  style={{ flex: 1 }}
                  variant="secondary"
                  label={t('driverApp.register.fromGallery')}
                  onPress={() => void handle(type, 'gallery')}
                  disabled={uploading !== null}
                />
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
