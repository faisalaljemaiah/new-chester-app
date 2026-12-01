import { colors, radius, spacing } from '@chester/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/motion';
import { Text } from '@/components/ui';
import { DEMO, demoRole, setDemoRole } from '@/lib/demo';
import { supabase } from '@/lib/supabase';

/** Floating switch in the demo build: shows the app as the patient or as the practitioner. */
export function DemoBar() {
  // Held in state so the label updates (the React Compiler would cache a plain call to demoRole()).
  const [role, setRole] = useState(demoRole);
  if (!DEMO) return null;
  const other = role === 'patient' ? 'practitioner' : 'patient';
  const switchView = async () => {
    setDemoRole(other);
    setRole(other);
    await supabase.auth.signInWithPassword({ email: `${other}@demo.mindwell`, password: 'demo' });
    router.replace('/');
  };
  return (
    <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.wrap}>
      <View pointerEvents="box-none" style={styles.row}>
        <PressableScale onPress={() => void switchView()} style={styles.pill}>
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
