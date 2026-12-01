import { colors, radius, spacing, type Practitioner, type Service } from '@chester/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FadeInView, PressableScale } from '@/components/motion';
import { Avatar, Card, Empty, Icon, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { confirm, showError } from '@/lib/dialogs';
import { firstName, formatDate, formatHours, formatTime, greeting, serviceLabels } from '@/lib/format';
import { useMyAppointments, useMyChangeRequests, usePractitioners } from '@/lib/queries';
import { rpc } from '@/lib/supabase';

/** The clinic's counselling services; tapping one shows only the practitioners who offer it. */
const services: { key: Service; label: string; ios: string; material: string }[] = [
  { key: 'individual', label: 'Individual', ios: 'person.fill', material: 'person' },
  { key: 'psychologist', label: 'Psychologist', ios: 'brain.head.profile', material: 'psychology' },
  { key: 'family', label: 'Family', ios: 'figure.2.and.child.holdinghands', material: 'family_restroom' },
  { key: 'child', label: 'Child & teen', ios: 'figure.child', material: 'child_care' },
];

/** Night-sky blue of the banner image, shown while it loads. */
const bannerColor = '#0B1521';
/** Banner layout: 'card' (rounded, inside the margins), 'wide' (edge to edge) or 'hero' (top of the screen behind the header). */
const BANNER = 'hero' as 'card' | 'wide' | 'hero'; // fai picked 'hero' on 2026-12-01

/**
 * Patient home, laid out after fai's reference: brand header, "Who we are" banner, services, then the practitioners.
 * Once a patient has booked, they stay with that practitioner: home shows them first, with a way to ask for a change.
 */
export default function Home() {
  const { user, patient } = useAuth();
  const [service, setService] = useState<Service | null>(null);
  const { data: practitioners } = usePractitioners();
  const { data: appointments } = useMyAppointments(user?.id);
  const scroll = useRef<ScrollViewInstance>(null);
  const [teamY, setTeamY] = useState(0);

  const upcoming = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'scheduled' && Date.parse(a.end_at) > Date.now())
        .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))[0],
    [appointments],
  );
  const { data: changeRequests } = useMyChangeRequests(user?.id);
  const pendingChange = changeRequests.find((r) => r.status === 'pending');
  const myPractitionerId = patient?.primary_practitioner_id ?? null;
  const mine = practitioners.find((p) => p.id === myPractitionerId);
  const shown = practitioners.filter((p) => p.id !== myPractitionerId && (!service || p.services.includes(service)));

  const withdrawChange = (id: string) =>
    confirm('Withdraw your request?', 'You will stay with your current practitioner.', 'Withdraw', 'Keep it', () =>
      rpc('withdraw_request', { p_request: id }).catch((e) => showError('Could not withdraw', e)),
    );

  const hero = BANNER === 'hero';
  const insets = useSafeAreaInsets();
  // White status bar text over the dark sky while home is showing; dark again on the other tabs.
  useFocusEffect(
    useCallback(() => {
      if (!hero) return;
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [hero]),
  );
  const onDark = hero ? '#FFFFFF' : colors.text;
  const header = (
    <View style={styles.header}>
      <PressableScale onPress={() => router.push('/(tabs)/profile')} hitSlop={8}>
        <Avatar name={patient?.display_name ?? '?'} size={40} />
      </PressableScale>
      <Text style={[styles.brand, { color: onDark }]}>MINDWELL</Text>
      <PressableScale
        onPress={() => router.push('/(tabs)/messages')}
        style={[styles.iconButton, hero && { backgroundColor: 'rgba(255,255,255,0.14)' }]}
        hitSlop={8}>
        <Icon ios="bell" material="notifications" color={onDark} size={22} />
      </PressableScale>
    </View>
  );
  // Clinic banner from fai: the MindWell name is part of the image. Tapping it jumps to the team.
  const banner = (
    <FadeInView index={0}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="MindWell Counselling Services. Meet our team"
        onPress={() => scroll.current?.scrollTo({ y: teamY, animated: true })}
        style={[styles.banner, BANNER === 'wide' && styles.bannerWide, hero && { borderRadius: 0 }]}>
        <Image
          source={require('../../../assets/images/banner-mindwell.jpg')}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      </PressableScale>
    </FadeInView>
  );

  return (
    <SafeAreaView edges={hero ? [] : ['top']} style={styles.root}>
      {!hero && header}

      <ScrollView ref={scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {hero ? (
          <View style={[styles.hero, { paddingTop: insets.top }]}>
            {header}
            <Text style={[styles.hello, styles.heroHello]}>
              {greeting()}, {firstName(patient?.display_name) || 'there'} 👋
            </Text>
            {banner}
          </View>
        ) : (
          <>
            <Text style={styles.hello}>
              {greeting()}, {firstName(patient?.display_name) || 'there'} 👋
            </Text>
            {banner}
          </>
        )}

        <FadeInView index={1} style={styles.services}>
          {services.map((s) => {
            const active = service === s.key;
            return (
              <PressableScale key={s.key} style={styles.service} onPress={() => setService(active ? null : s.key)}>
                <View style={[styles.serviceIcon, active && { backgroundColor: colors.primary }]}>
                  <Icon ios={s.ios} material={s.material} color={active ? colors.onPrimary : colors.primary} />
                </View>
                <Text variant="small" style={{ color: colors.text }}>
                  {s.label}
                </Text>
              </PressableScale>
            );
          })}
        </FadeInView>

        {upcoming && (
          <Card onPress={() => router.push(`/session/${upcoming.id}`)} style={styles.row}>
            <View style={styles.upcomingIcon}>
              <Icon ios="calendar" material="event" color={colors.primary} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="small">Your next session</Text>
              <Text variant="heading">{upcoming.practitioner_name}</Text>
              <Text variant="small">
                {formatDate(upcoming.start_at)} · {formatTime(upcoming.start_at)}
              </Text>
            </View>
            <Icon ios="chevron.right" material="chevron_right" color={colors.textMuted} size={18} />
          </Card>
        )}

        {mine && (
          <FadeInView index={2} style={{ gap: spacing.md }}>
            <View style={{ gap: 4 }}>
              <Text style={styles.sectionTitle}>Your practitioner</Text>
              <Text variant="muted">You'll see {mine.display_name} for all your sessions.</Text>
            </View>
            <PractitionerCard p={mine} action="Book a session" />
            {pendingChange ? (
              <Card style={{ gap: spacing.sm }}>
                <View style={styles.row}>
                  <Icon ios="hourglass" material="hourglass_top" color={colors.warning} size={20} />
                  <Text variant="heading" style={{ flex: 1 }}>
                    Change of practitioner requested
                  </Text>
                </View>
                <Text variant="muted">
                  {pendingChange.to_practitioner_name
                    ? `You asked to move to ${pendingChange.to_practitioner_name}.`
                    : 'You asked the clinic to choose a new practitioner for you.'}{' '}
                  We'll let you know once the clinic has reviewed it.
                </Text>
                <PressableScale onPress={() => withdrawChange(pendingChange.id)} style={styles.linkButton}>
                  <Text style={styles.linkText}>Withdraw request</Text>
                </PressableScale>
              </Card>
            ) : (
              <PressableScale onPress={() => router.push('/change-practitioner')} style={styles.changeButton}>
                <Icon ios="arrow.left.arrow.right" material="swap_horiz" color={colors.primary} size={20} />
                <Text style={styles.changeText}>Request a change of practitioner</Text>
              </PressableScale>
            )}
          </FadeInView>
        )}

        <View onLayout={(e) => setTeamY(e.nativeEvent.layout.y - spacing.md)} style={{ gap: 4 }}>
          <Text style={styles.sectionTitle}>{mine ? 'Meet the rest of our team' : 'Meet our practitioners'}</Text>
          <Text variant="muted">
            {mine
              ? 'Every practitioner sees patients in the evening, from 4 PM.'
              : 'Choose the practitioner you would like to stay with. Our clinic opens from 4 PM.'}
          </Text>
        </View>
        {shown.length === 0 ? <Empty text="No practitioners in this area yet." /> : null}
        {shown.map((p, i) => (
          <FadeInView key={p.id} index={i + 3}>
            <PractitionerCard p={p} action={mine ? undefined : 'Book Now'} />
          </FadeInView>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Practitioner photo card with their working hours. Without an `action`, the card has no booking button. */
function PractitionerCard({ p, action }: { p: Practitioner; action?: string }) {
  const open = () => router.push(`/practitioner/${p.id}`);
  const initials = p.display_name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <PressableScale onPress={open} scaleTo={0.98} style={styles.doctorCard}>
      {p.photo_url ? (
        <Image source={{ uri: p.photo_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <LinearGradient
          colors={['#B9A4F7', colors.primary, colors.primaryPressed]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.doctorPlaceholder]}>
          <Text style={styles.initials}>{initials}</Text>
        </LinearGradient>
      )}
      <LinearGradient colors={['rgba(20,16,40,0)', 'rgba(20,16,40,0.75)']} style={styles.doctorShade} />

      <View style={styles.doctorTop}>
        <View style={styles.badge}>
          <Icon ios="checkmark.seal.fill" material="verified" color={colors.primary} size={14} />
          <Text style={styles.badgeText}>
            {serviceLabels[p.services[0]]}
            {p.services.length > 1 ? ` +${p.services.length - 1}` : ''}
          </Text>
        </View>
        <View style={styles.badge}>
          <Icon ios="clock" material="schedule" color={colors.primary} size={14} />
          <Text style={styles.badgeText}>{p.session_minutes} min</Text>
        </View>
      </View>

      <View style={styles.doctorBottom}>
        <View style={{ flex: 1 }}>
          <Text style={styles.doctorName}>{p.display_name}</Text>
          <Text style={styles.doctorTitle}>{p.title}</Text>
          {formatHours(p.weekly_hours).map((line) => (
            <View key={line} style={styles.hoursRow}>
              <Icon ios="clock" material="schedule" color="rgba(255,255,255,0.85)" size={13} />
              <Text style={styles.doctorHours}>{line}</Text>
            </View>
          ))}
        </View>
        {action ? (
          <PressableScale onPress={open} style={styles.bookButton}>
            <Text style={styles.bookText}>{action}</Text>
          </PressableScale>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  brand: { fontSize: 16, fontWeight: '700', letterSpacing: 2, color: colors.text },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.lg },
  hello: { fontSize: 15, color: colors.textMuted },

  banner: { aspectRatio: 3, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: bannerColor },
  bannerWide: { borderRadius: 0, marginHorizontal: -spacing.xl },
  hero: {
    backgroundColor: bannerColor,
    marginHorizontal: -spacing.xl,
    marginTop: -spacing.sm,
    gap: spacing.md,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
  },
  heroHello: { color: 'rgba(255,255,255,0.75)', paddingHorizontal: spacing.xl },

  services: { flexDirection: 'row', justifyContent: 'space-between' },
  service: { alignItems: 'center', gap: spacing.sm, width: 76 },
  serviceIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  upcomingIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: colors.text, letterSpacing: -0.4 },

  doctorCard: { height: 230, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.primary },
  doctorPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 72, fontWeight: '700', color: 'rgba(255,255,255,0.35)', letterSpacing: -2 },
  doctorShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  doctorTop: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.md },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: { fontSize: 12, fontWeight: '600', color: colors.text },
  doctorBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    padding: spacing.lg,
  },
  doctorName: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', letterSpacing: -0.4 },
  doctorTitle: { fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  doctorHours: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 14,
  },
  changeText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  linkButton: { alignSelf: 'flex-start', paddingVertical: 4 },
  linkText: { fontSize: 14, fontWeight: '600', color: colors.danger },
  bookButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
  },
  bookText: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
