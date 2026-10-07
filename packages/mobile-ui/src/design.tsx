/**
 * Richer shared components used by both apps' screens:
 *   <Avatar name="Ram Bahadur" />              coloured circle with initials
 *   <IconButton icon="phone" label="Call" />   round action button
 *   <Chip icon="star" label="4.8" />           small pill
 *   <StatTile icon="cash" label="Today" value="Rs 450" />
 *   <PlaceTimeline pickup={…} drop={…} />      green dot ─ ─ red square
 *   <StepProgress steps={[…]} current={1} />   ride progress bar
 *   <Sheet>…</Sheet>                           white bottom panel over a map
 *   <PulseRing />                              "searching" animation
 */
import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, shadow, shadowStrong, sizes } from './theme';
import { Icon, type IconName } from './ui';

const AVATAR_COLORS = ['#0F7B3F', '#1E6FD9', '#8E44AD', '#D35400', '#16A085', '#C0392B', '#2C3E50'];

export function Avatar({ name, size = 48 }: { name: string | null | undefined; size?: number }) {
  const clean = (name ?? '').trim();
  const initials = clean
    ? clean
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
    : '?';
  const color = AVATAR_COLORS[(clean.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.white, fontWeight: '800', fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

export function IconButton(props: {
  icon: IconName;
  onPress: () => void;
  label?: string;
  color?: string;
  background?: string;
  size?: number;
  disabled?: boolean;
}) {
  const size = props.size ?? 56;
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      style={({ pressed }) => ({ alignItems: 'center', gap: 4, opacity: props.disabled ? 0.4 : pressed ? 0.7 : 1 })}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: props.background ?? colors.primaryLight,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={props.icon} size={size * 0.46} color={props.color ?? colors.primary} />
      </View>
      {props.label ? <Text style={{ fontSize: 13, fontWeight: '700', color: colors.muted }}>{props.label}</Text> : null}
    </Pressable>
  );
}

type ChipTone = 'neutral' | 'green' | 'yellow' | 'red' | 'blue' | 'dark';

const CHIP_TONES: Record<ChipTone, { bg: string; fg: string }> = {
  neutral: { bg: '#EEF1F3', fg: colors.muted },
  green: { bg: colors.primaryLight, fg: colors.primaryDark },
  yellow: { bg: colors.accentLight, fg: '#7A5A00' },
  red: { bg: colors.dangerBg, fg: colors.danger },
  blue: { bg: colors.infoBg, fg: colors.info },
  dark: { bg: colors.text, fg: colors.white },
};

export function Chip({ label, icon, tone = 'neutral', style }: { label: string; icon?: IconName; tone?: ChipTone; style?: ViewStyle }) {
  const t = CHIP_TONES[tone];
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start' }, style]}>
      {icon && <Icon name={icon} size={15} color={t.fg} />}
      <Text style={{ fontSize: 13, fontWeight: '800', color: t.fg }}>{label}</Text>
    </View>
  );
}

export function StatTile({ icon, label, value, tone = colors.primary }: { icon: IconName; label: string; value: string; tone?: string }) {
  return (
    <View style={[styles.stat, shadow]}>
      <View style={[styles.statIcon, { backgroundColor: `${tone}1A` }]}>
        <Icon name={icon} size={20} color={tone} />
      </View>
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export interface TimelinePlace {
  title: string;
  subtitle?: string;
}

/** Pickup (green dot) → drop (red square), joined by a dashed line. */
export function PlaceTimeline({ pickup, drop, active }: { pickup: TimelinePlace; drop: TimelinePlace; active?: 'pickup' | 'drop' }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ alignItems: 'center', paddingTop: 5 }}>
        <View style={[styles.dot, { backgroundColor: colors.pickup }]} />
        <View style={styles.dash} />
        <View style={[styles.square, { backgroundColor: colors.drop }]} />
      </View>
      <View style={{ flex: 1, gap: 14 }}>
        <TimelineRow place={pickup} faded={active === 'drop'} />
        <TimelineRow place={drop} faded={active === 'pickup'} />
      </View>
    </View>
  );
}

function TimelineRow({ place, faded }: { place: TimelinePlace; faded?: boolean }) {
  return (
    <View style={{ opacity: faded ? 0.45 : 1 }}>
      <Text style={{ fontSize: sizes.text, fontWeight: '800', color: colors.text }} numberOfLines={2}>
        {place.title}
      </Text>
      {place.subtitle ? <Text style={{ fontSize: sizes.small, color: colors.muted, marginTop: 1 }}>{place.subtitle}</Text> : null}
    </View>
  );
}

/** A row of steps: done (filled), current (highlighted), upcoming (grey). */
export function StepProgress({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= current ? colors.primary : colors.border }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {steps.map((s, i) => (
          <Text
            key={s}
            numberOfLines={1}
            style={{ flex: 1, fontSize: 12, fontWeight: i === current ? '800' : '600', color: i === current ? colors.primary : colors.subtle, textAlign: i === 0 ? 'left' : i === steps.length - 1 ? 'right' : 'center' }}
          >
            {s}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** White rounded panel at the bottom of a map screen. */
export function Sheet({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <SafeAreaView edges={['bottom']} style={[styles.sheet, shadowStrong, style]}>
      <View style={styles.handle} />
      {children}
    </SafeAreaView>
  );
}

/** Expanding rings — "we're looking for you". */
export function PulseRing({ size = 64, color = colors.primary, icon = 'rickshaw' }: { size?: number; color?: string; icon?: IconName }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(anim, { toValue: 1, duration: 1600, easing: Easing.out(Easing.ease), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const ring = {
    position: 'absolute' as const,
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: color,
    opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }],
  };
  return (
    <View style={{ width: size * 2.1, height: size * 2.1, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={ring} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={size * 0.5} color={colors.white} />
      </View>
    </View>
  );
}

export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
      <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text }}>{title}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 12, gap: 6 },
  statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 20, fontWeight: '900', color: colors.text },
  statLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#BFE5CF' },
  square: { width: 13, height: 13, borderRadius: 3 },
  dash: { width: 2, flex: 1, minHeight: 20, marginVertical: 4, borderLeftWidth: 2, borderColor: colors.border, borderStyle: 'dashed' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingBottom: 14, gap: 14 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginTop: 8 },
});

/** Icon + title (+ subtitle) at the top of a Card, so every settings card looks the same. */
export function CardHeader({ icon, title, subtitle, tone = colors.primary }: { icon: IconName; title: string; subtitle?: string; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: `${tone}1A`, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={22} color={tone} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

/** A tappable row inside a Card: icon, text, chevron. */
export function LinkRow({ icon, title, subtitle, onPress, tone = colors.primary }: { icon: IconName; title: string; subtitle?: string; onPress: () => void; tone?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: `${tone}1A`, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={22} color={tone} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
      <Icon name="chevron-right" size={24} color={colors.subtle} />
    </Pressable>
  );
}

/** Two or more choices in one pill, e.g. the language switch. */
export function SegmentedControl<T extends string>({ value, options, onChange }: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.background, borderRadius: 14, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[{ flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.card : 'transparent' }, on ? shadow : null]}
          >
            <Text style={{ fontSize: 16, fontWeight: '800', color: on ? colors.primary : colors.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Friendly "nothing here yet" block for empty lists. */
export function EmptyState({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 10, padding: 32 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={40} color={colors.primary} />
      </View>
      <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' }}>{title}</Text>
      {hint ? <Text style={{ fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 21 }}>{hint}</Text> : null}
    </View>
  );
}
