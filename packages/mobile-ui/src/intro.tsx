/// <reference path="./images.d.ts" />
/**
 * Branding pieces shared by both apps.
 *   <BrandLogo size={64} />                       the logo tile (white rounded square)
 *   <AppIntro background="#0F7B3F" onDone={…} />  opening animation shown once per launch
 *
 * The intro uses React Native's built-in Animated (no extra library):
 *   logo springs in → name slides up → tagline fades in → short hold → everything fades out.
 */
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import logo from '../assets/logo.png';
import { colors, shadowStrong } from './theme';

export function BrandLogo({ size = 64, style }: { size?: number; style?: object }) {
  return <Image source={logo} style={[{ width: size, height: size, borderRadius: size / 4 }, style]} accessibilityIgnoresInvertColors />;
}

/** Total time on screen (ms) when animations are on. */
export const INTRO_DURATION_MS = 2100;

export function AppIntro({ background, tagline, onDone }: { background: string; tagline: string; onDone: () => void }) {
  const { t } = useTranslation();
  const logoScale = useRef(new Animated.Value(0.4)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const nameY = useRef(new Animated.Value(24)).current;
  const nameOpacity = useRef(new Animated.Value(0)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduceMotion) => {
        if (cancelled) return;
        if (reduceMotion) {
          // No movement: just show it briefly.
          logoScale.setValue(1);
          logoOpacity.setValue(1);
          nameY.setValue(0);
          nameOpacity.setValue(1);
          taglineOpacity.setValue(1);
          Animated.sequence([Animated.delay(900), Animated.timing(screenOpacity, { toValue: 0, duration: 300, useNativeDriver: true })]).start(() => done.current());
          return;
        }
        Animated.sequence([
          Animated.parallel([
            Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
            Animated.timing(logoOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(nameY, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.timing(nameOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
          ]),
          Animated.timing(taglineOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
          Animated.delay(650),
          Animated.timing(screenOpacity, { toValue: 0, duration: 350, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]).start(({ finished }) => {
          if (finished) done.current();
        });
      });
    return () => {
      cancelled = true;
    };
  }, [logoOpacity, logoScale, nameOpacity, nameY, screenOpacity, taglineOpacity]);

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: background, opacity: screenOpacity }]}>
      <View style={styles.center}>
        <Animated.View style={[styles.logoWrap, shadowStrong, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
          <BrandLogo size={112} style={{ borderRadius: 28 }} />
        </Animated.View>
        <Animated.Text style={[styles.name, { opacity: nameOpacity, transform: [{ translateY: nameY }] }]}>{t('common.appName')}</Animated.Text>
        <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>{tagline}</Animated.Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
  center: { alignItems: 'center', gap: 14 },
  logoWrap: { borderRadius: 28, backgroundColor: colors.white },
  name: { color: colors.white, fontSize: 38, fontWeight: '600', letterSpacing: 0.5 },
  tagline: { color: 'rgba(255,255,255,0.85)', fontSize: 16, fontWeight: '400' },
});
