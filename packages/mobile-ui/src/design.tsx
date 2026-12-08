/**
 * Richer shared components used by both apps' screens:
 *   <Avatar name="Ram Bahadur" />              initials in a neutral circle
 *   <IconButton icon="phone" label="Call" />   round action button
 *   <Chip icon="star" label="4.8" />           small tag
 *   <StatTile label="Today" value="Rs 450" />  a label and a figure
 *   <PlaceTimeline pickup={…} drop={…} />      the route line: green dot ─ ─ red square
 *   <StepProgress steps={[…]} current={1} />   ride progress bar
 *   <Sheet>…</Sheet>                           white bottom panel over a map
 *   <PulseRing />                              "searching" animation (only while really searching)
 *   <LiveDot />                                small "this is live" dot
 *   <PlateTag plate="LU 1 PA 1001" />          the auto's number plate
 */
import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, shadowStrong, sizes, tabular, weight } from './theme';
import { Icon, type IconName } from './ui';

export function Avatar({ name, size = 48 }: { name: string | null | undefined; size?: number }) {
  const clean = (name ?? '').trim();
  const initials = clean
    ? clean
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
    : '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.muted, fontWeight: weight.semibold, fontSize: size * 0.36 }}>{initials}</Text>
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
          backgroundColor: props.background ?? colors.raised,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={props.icon} size={Math.round(size * 0.44)} color={props.color ?? colors.text} />
      </View>
      {props.label ? <Text style={{ fontSize: 13, fontWeight: weight.medium, color: colors.muted }}>{props.label}</Text> : null}
    </Pressable>
  );
}

type ChipTone = 'neutral' | 'green' | 'yellow' | 'red' | 'blue' | 'dark';

const CHIP_TONES: Record<ChipTone, { bg: string; fg: string }> = {
  neutral: { bg: colors.raised, fg: colors.muted },
  green: { bg: colors.primaryLight, fg: colors.primaryDark },
  yellow: { bg: colors.accentLight, fg: '#6B4E00' },
  red: { bg: colors.dangerBg, fg: colors.danger },
  blue: { bg: colors.infoBg, fg: colors.info },
  dark: { bg: colors.text, fg: colors.white },
};

export function Chip({ label, icon, tone = 'neutral', style }: { label: string; icon?: IconName; tone?: ChipTone; style?: ViewStyle }) {
  const t = CHIP_TONES[tone];
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' }, style]}>
      {icon && <Icon name={icon} size={14} color={t.fg} />}
      <Text style={[{ fontSize: 13, fontWeight: weight.medium, color: t.fg }, tabular]}>{label}</Text>
    </View>
  );
}

/** A label and a figure. Put several in a <StatRow> so they share one card. */
export function StatTile({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.statValue, emphasis && { color: colors.primary }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

/** One card holding a row of <StatTile>s, split by hairlines. */
export function StatRow({ children }: { children: ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  return (
    <View style={styles.statRow}>
      {items.map((child, i) => (
        <View key={i} style={{ flex: 1, flexDirection: 'row' }}>
          {i > 0 && <View style={{ width: 1, backgroundColor: colors.border, marginRight: 16 }} />}
          {child}
        </View>
      ))}
    </View>
  );
}

export interface TimelinePlace {
  title: string;
  subtitle?: string;
}

/** The route line: pickup (green dot) → drop (red square), joined by a dashed line. */
export function PlaceTimeline({ pickup, drop, active }: { pickup: TimelinePlace; drop: TimelinePlace; active?: 'pickup' | 'drop' }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ alignItems: 'center', paddingTop: 6 }}>
        <View style={[styles.dot, { backgroundColor: colors.pickup }]} />
        <View style={styles.dash} />
        <View style={[styles.square, { backgroundColor: colors.drop }]} />
      </View>
      <View style={{ flex: 1, gap: 16 }}>
        <TimelineRow place={pickup} faded={active === 'drop'} />
        <TimelineRow place={drop} faded={active === 'pickup'} />
      </View>
    </View>
  );
}

function TimelineRow({ place, faded }: { place: TimelinePlace; faded?: boolean }) {
  return (
    <View style={{ opacity: faded ? 0.45 : 1 }}>
      <Text style={{ fontSize: sizes.text - 1, fontWeight: weight.medium, color: colors.text, lineHeight: 22 }} numberOfLines={2}>
        {place.title}
      </Text>
      {place.subtitle ? <Text style={{ fontSize: sizes.small, color: colors.subtle, lineHeight: 20 }}>{place.subtitle}</Text> : null}
    </View>
  );
}

/** A row of steps: done (filled), current (highlighted), upcoming (grey). */
export function StepProgress({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= current ? colors.primary : colors.border }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {steps.map((s, i) => (
          <Text
            key={s}
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 13,
              fontWeight: i === current ? weight.semibold : weight.regular,
              color: i === current ? colors.text : colors.subtle,
              textAlign: i === 0 ? 'left' : i === steps.length - 1 ? 'right' : 'center',
            }}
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

/** One soft ring around an icon — only while we are really searching (live). */
export function PulseRing({ size = 64, color = colors.primary, icon = 'rickshaw' }: { size?: number; color?: string; icon?: IconName }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(anim, { toValue: 1, duration: 2000, easing: Easing.out(Easing.cubic), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const ring = {
    position: 'absolute' as const,
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: color,
    opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0] }),
    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
  };
  return (
    <View style={{ width: size * 1.7, height: size * 1.7, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={ring} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={size * 0.5} color={colors.white} />
      </View>
    </View>
  );
}

/** Small status dot: green = live/online, grey = off. */
export function LiveDot({ on, size = 10 }: { on: boolean; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: on ? colors.primary : colors.subtle,
        borderWidth: 2,
        borderColor: on ? '#BFDDCB' : colors.border,
      }}
    />
  );
}

/** The auto's number plate, drawn like a plate: dark, white letters, tabular. */
export function PlateTag({ plate }: { plate: string }) {
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: colors.text, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text style={[{ color: colors.white, fontSize: 13, fontWeight: weight.semibold, letterSpacing: 0.5 }, tabular]}>{plate}</Text>
    </View>
  );
}

/** A quiet label above a group of cards (settings). Sits closer to its own group than to the one above. */
export function GroupLabel({ children }: { children: string }) {
  return <Text style={{ fontSize: 14, color: colors.subtle, marginTop: 12, marginBottom: -8 }}>{children}</Text>;
}

export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
      <Text style={{ fontSize: 18, fontWeight: weight.semibold, color: colors.text }}>{title}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: sizes.radius, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 16 },
  statValue: { fontSize: 22, fontWeight: weight.semibold, color: colors.text },
  statLabel: { fontSize: 13, color: colors.subtle },
  dot: { width: 12, height: 12, borderRadius: 6 },
  square: { width: 12, height: 12, borderRadius: 2 },
  dash: { width: 2, flex: 1, minHeight: 20, marginVertical: 4, borderLeftWidth: 2, borderColor: colors.border, borderStyle: 'dashed' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingBottom: 16, gap: 16 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 8 },
});

/** Icon + title (+ subtitle) at the top of a Card, so every settings card looks the same. */
export function CardHeader({ icon, title, subtitle, tone = colors.subtle }: { icon: IconName; title: string; subtitle?: string; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 24, alignItems: 'center' }}>
        <Icon name={icon} size={22} color={tone} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, fontWeight: weight.semibold, color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 14, color: colors.subtle, marginTop: 2, lineHeight: 20 }}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

/** A tappable row inside a Card: icon, text, chevron. `tone` colours the icon and title (e.g. danger). */
export function LinkRow({ icon, title, subtitle, onPress, tone }: { icon: IconName; title: string; subtitle?: string; onPress: () => void; tone?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 24, alignItems: 'center' }}>
        <Icon name={icon} size={22} color={tone ?? colors.subtle} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, fontWeight: weight.medium, color: tone ?? colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 14, color: colors.subtle, marginTop: 2, lineHeight: 20 }}>{subtitle}</Text> : null}
      </View>
      <Icon name="chevron-right" size={22} color={colors.subtle} />
    </Pressable>
  );
}

/** Two or more choices in one control, e.g. the language switch. */
export function SegmentedControl<T extends string>({ value, options, onChange }: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.raised, borderRadius: sizes.control, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: sizes.control - 4,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? colors.card : 'transparent',
              borderWidth: on ? 1 : 0,
              borderColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: on ? weight.semibold : weight.medium, color: on ? colors.text : colors.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "Nothing here yet" block for empty lists. */
export function EmptyState({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, padding: 32 }}>
      <Icon name={icon} size={36} color={colors.subtle} />
      <Text style={{ fontSize: 17, fontWeight: weight.semibold, color: colors.text, textAlign: 'center' }}>{title}</Text>
      {hint ? <Text style={{ fontSize: 14, color: colors.subtle, textAlign: 'center', lineHeight: 21 }}>{hint}</Text> : null}
    </View>
  );
}
