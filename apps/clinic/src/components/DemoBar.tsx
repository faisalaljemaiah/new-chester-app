import { colors, radius, spacing } from '@chester/shared';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/motion';
import { Text } from '@/components/ui';
import { DEMO, demoRole, switchDemoRole } from '@/lib/demo';

/** Floating switch in the demo build: shows the app as the patient or as the practitioner. */
export function DemoBar() {
  if (!DEMO) return null;
  const other = demoRole() === 'patient' ? 'practitioner' : 'patient';
  return (
    <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.wrap}>
      <View pointerEvents="box-none" style={styles.row}>
        <PressableScale onPress={switchDemoRole} style={styles.pill}>
          <Text style={styles.text}>Demo · view as {other}</Text>
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Sits just above the tab bars, clear of the screen headers.
  wrap: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  row: { alignItems: 'center', paddingBottom: 96 },
  pill: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  text: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
});
