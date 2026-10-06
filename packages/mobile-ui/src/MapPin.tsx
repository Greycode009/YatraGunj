/** The fixed pin in the middle of the map (its tip marks the chosen spot). */
import { StyleSheet, View } from 'react-native';
import { colors } from './theme';

export function CenterPin({ color }: { color?: string }) {
  const c = color ?? colors.pickup;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={[styles.head, { backgroundColor: c }]}>
        <View style={styles.dot} />
      </View>
      <View style={[styles.stick, { backgroundColor: c }]} />
      <View style={styles.shadow} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: '50%', top: '50%', marginLeft: -18, marginTop: -58, alignItems: 'center' },
  head: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 4,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  stick: { width: 4, height: 18 },
  shadow: { width: 12, height: 4, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.25)' },
});
