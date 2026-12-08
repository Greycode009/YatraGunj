/**
 * The apps' basic building blocks. Like normal React components — the only
 * difference from the web: <View> instead of <div>, <Text> instead of <p>/<span>,
 * <Pressable> instead of <button>, and styles are JS objects (no CSS files).
 */
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, sizes, weight } from './theme';

/** Any icon from https://icons.expo.fyi (set: MaterialCommunityIcons). */
export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

/** Page wrapper: safe area (notch/status bar) + scrolling + padding + optional pull-to-refresh. */
export function Screen(props: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
}) {
  const { children, scroll = true, refreshing, onRefresh, padded = true } = props;
  const content = [styles.content, !padded && { padding: 0 }];
  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? <RefreshControl refreshing={refreshing ?? false} onRefresh={onRefresh} colors={[colors.primary]} /> : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children, muted, center }: { children: ReactNode; muted?: boolean; center?: boolean }) {
  return <Text style={[styles.body, muted && { color: colors.muted }, center && { textAlign: 'center' }]}>{children}</Text>;
}

type ButtonVariant = 'primary' | 'danger' | 'secondary' | 'dark' | 'accent';

const BUTTON_COLORS: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, fg: colors.white },
  danger: { bg: colors.danger, fg: colors.white },
  dark: { bg: colors.text, fg: colors.white },
  accent: { bg: colors.accent, fg: colors.text },
  secondary: { bg: colors.card, fg: colors.text, border: colors.border },
};

export function BigButton(props: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const variant = BUTTON_COLORS[props.variant ?? 'primary'];
  const inactive = props.disabled || props.loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: variant.bg },
        variant.border ? { borderWidth: 1, borderColor: variant.border } : null,
        inactive && styles.disabled,
        pressed && !inactive && { opacity: 0.9, transform: [{ scale: 0.98 }] },
        props.style,
      ]}
    >
      {props.loading ? (
        <ActivityIndicator color={variant.fg} />
      ) : (
        <View style={styles.buttonInner}>
          {props.icon && <Icon name={props.icon} size={20} color={variant.fg} />}
          <Text style={[styles.buttonText, { color: variant.fg }]} numberOfLines={1}>
            {props.label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function TextField(props: TextInputProps & { label: string; hint?: string; error?: string | null; icon?: IconName }) {
  const { label, hint, error, style, icon, ...inputProps } = props;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrap, error ? { borderColor: colors.danger } : null]}>
        {icon && <Icon name={icon} size={20} color={colors.subtle} />}
        <TextInput placeholderTextColor={colors.subtle} style={[styles.input, style]} {...inputProps} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Coloured message box for errors / warnings / success / info. */
export function Banner({ kind, children }: { kind: 'error' | 'warning' | 'success' | 'info'; children: ReactNode }) {
  const tone = {
    error: { bg: colors.dangerBg, fg: colors.danger, icon: 'alert-circle' as const },
    warning: { bg: colors.warningBg, fg: colors.warning, icon: 'alert' as const },
    success: { bg: colors.successBg, fg: colors.primaryDark, icon: 'check-circle' as const },
    info: { bg: colors.infoBg, fg: colors.info, icon: 'information' as const },
  }[kind];
  return (
    <View style={[styles.banner, { backgroundColor: tone.bg }]}>
      <Icon name={tone.icon} size={20} color={tone.fg} />
      <Text style={[styles.bannerText, { color: tone.fg }]}>{children}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: sizes.gap },
  title: { fontSize: sizes.title, fontWeight: weight.semibold, color: colors.text, lineHeight: 34 },
  body: { fontSize: sizes.text, color: colors.text, lineHeight: 26 },
  button: { minHeight: sizes.touch, borderRadius: sizes.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { fontSize: sizes.button, fontWeight: weight.semibold },
  disabled: { opacity: 0.4 },
  label: { fontSize: sizes.small + 1, fontWeight: weight.medium, color: colors.muted },
  inputWrap: {
    minHeight: sizes.touch,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: sizes.control,
    paddingHorizontal: 16,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: { flex: 1, fontSize: 18, color: colors.text, paddingVertical: 12 },
  hint: { fontSize: sizes.small, color: colors.subtle, lineHeight: 20 },
  error: { fontSize: sizes.small, color: colors.danger, fontWeight: weight.medium },
  card: { backgroundColor: colors.card, borderRadius: sizes.radius, padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border },
  banner: { borderRadius: sizes.control, padding: 12, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bannerText: { flex: 1, fontSize: sizes.small + 1, fontWeight: weight.medium, lineHeight: 22 },
});
