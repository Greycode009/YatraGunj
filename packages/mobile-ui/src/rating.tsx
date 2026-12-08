/**
 * Rating after a finished trip (used by both apps):
 *   <RatingCard title="How was your trip?" name="Ram" tags={RIDER_TAGS} onSubmit={…} onSkip={…} />
 * Big tappable stars, quick tag chips (labels from i18n `rating.tags.*`), optional comment.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { RatingTag, SubmitRatingRequest } from '@autoride/types';
import { Avatar } from './design';
import { colors, weight } from './theme';
import { Banner, BigButton, Icon } from './ui';

/** Read-only or tappable row of 5 stars. */
export function Stars({ value, size = 22, onChange }: { value: number; size?: number; onChange?: (score: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: size > 30 ? 8 : 2 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = <Icon name={n <= value ? 'star' : 'star-outline'} size={size} color={n <= value ? colors.accent : colors.subtle} />;
        return onChange ? (
          <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="button" accessibilityLabel={`${n}`} hitSlop={6}>
            {star}
          </Pressable>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

export function RatingCard(props: {
  title: string;
  name: string | null;
  /** Which quick tags to offer (RIDER_TAGS or PASSENGER_TAGS). */
  tags: readonly RatingTag[];
  busy?: boolean;
  error?: string | null;
  onSubmit: (input: SubmitRatingRequest) => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<RatingTag[]>([]);
  const [comment, setComment] = useState('');

  // Positive tags for good scores, the rest for bad ones (the lists are ordered good -> bad).
  const negative = new Set<RatingTag>(['rude', 'unsafe', 'late', 'overcharged', 'wrong_pickup']);
  const visibleTags = score === 0 ? [] : props.tags.filter((tag) => (score >= 4 ? !negative.has(tag) : true));

  function toggle(tag: RatingTag) {
    setPicked((list) => (list.includes(tag) ? list.filter((x) => x !== tag) : [...list, tag]));
  }

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 16, alignItems: 'center' }}>
      <Avatar name={props.name} size={56} />
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={{ fontSize: 19, fontWeight: weight.semibold, color: colors.text, textAlign: 'center' }}>{props.title}</Text>
        {props.name ? <Text style={{ fontSize: 15, color: colors.muted }}>{props.name}</Text> : null}
      </View>

      <Stars value={score} size={44} onChange={setScore} />

      {visibleTags.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {visibleTags.map((tag) => {
            const on = picked.includes(tag);
            return (
              <Pressable
                key={tag}
                onPress={() => toggle(tag)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: on ? colors.primary : colors.border,
                  backgroundColor: on ? colors.primaryLight : colors.card,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: weight.medium, color: on ? colors.primaryDark : colors.muted }}>{t(`rating.tags.${tag}`)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {score > 0 && (
        <TextInput
          value={comment}
          onChangeText={setComment}
          placeholder={t('rating.comment')}
          placeholderTextColor={colors.subtle}
          maxLength={300}
          multiline
          style={{
            alignSelf: 'stretch',
            minHeight: 60,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            padding: 12,
            fontSize: 16,
            color: colors.text,
            textAlignVertical: 'top',
          }}
        />
      )}

      {props.error ? <Banner kind="error">{props.error}</Banner> : null}

      <View style={{ alignSelf: 'stretch', gap: 8 }}>
        <BigButton
          label={t('rating.submit')}
          icon="star"
          disabled={score === 0}
          loading={props.busy}
          onPress={() => {
            // Drop tags that are hidden for this score
            const tags = picked.filter((tag) => visibleTags.includes(tag));
            props.onSubmit({ score, tags, ...(comment.trim() ? { comment: comment.trim() } : {}) });
          }}
        />
        <Pressable onPress={props.onSkip} style={{ alignSelf: 'center', padding: 8 }} accessibilityRole="button">
          <Text style={{ fontSize: 15, fontWeight: '500', color: colors.muted }}>{t('rating.skip')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
