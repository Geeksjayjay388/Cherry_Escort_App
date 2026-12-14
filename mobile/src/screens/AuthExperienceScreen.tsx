import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, CheckCircle2, Mail, MapPin, ShieldCheck, Sparkles, UserCheck } from 'lucide-react-native';
import { COLORS, RADII } from '../theme/tokens';
import { KENYA_LOCATIONS } from '../services/marketplaceData';
import { useCherry } from '../context/useCherry';
import { CherryBrandMark, PrimaryButton } from '../components/CherryUI';

export function AuthExperienceScreen() {
  const {
    firebaseUser,
    needsOnboarding,
    supabaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    completeOnboarding,
    logout,
    openLegalModal,
    pushToast,
  } = useCherry();

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Onboarding fields
  const [role, setRole] = useState<'client' | 'provider'>('client');
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [neighborhood, setNeighborhood] = useState<string>('Westlands');
  const [ageText, setAgeText] = useState('24');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [submittingProfile, setSubmittingProfile] = useState(false);
  const [showLocations, setShowLocations] = useState(false);

  const handleEmailAuth = async () => {
    if (!email.trim() || password.length < 6) {
      pushToast({
        title: 'Enter valid credentials',
        description: 'Provide your email address and a password (6+ characters).',
        variant: 'warning',
      });
      return;
    }
    setSubmittingAuth(true);
    try {
      if (authTab === 'signin') {
        const res = await signInWithEmail(email, password);
        if (!res.ok) {
          pushToast({ title: 'Sign-in failed', description: res.error, variant: 'error' });
        }
      } else {
        const res = await signUpWithEmail(email, password);
        if (!res.ok) {
          pushToast({ title: 'Sign-up failed', description: res.error, variant: 'error' });
        } else if (res.needsConfirmation) {
          pushToast({
            title: 'Check your email',
            description: 'Confirm your email link to finish creating your Cherry account.',
            variant: 'info',
          });
        }
      }
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleOnboarding = async () => {
    const parsedAge = Number(ageText);
    if (!displayName.trim()) {
      pushToast({ title: 'Display name required', variant: 'warning' });
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 18 || parsedAge > 99) {
      pushToast({ title: '18+ required', description: 'Enter an age between 18 and 99.', variant: 'warning' });
      return;
    }
    setSubmittingProfile(true);
    try {
      await completeOnboarding({
        role,
        displayName,
        neighborhood,
        age: parsedAge,
        phone,
        bio,
      });
    } finally {
      setSubmittingProfile(false);
    }
  };

  if (firebaseUser && needsOnboarding) {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: COLORS.bg }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.topRow}>
            <CherryBrandMark size="md" showTagline />
            <Pressable onPress={() => void logout()} style={styles.signOutPill}>
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>

          <LinearGradient colors={[COLORS.ink, COLORS.cherryDeep, COLORS.cherryDark]} style={styles.heroBanner}>
            <Text style={styles.heroKicker}>COMPLETE YOUR PROFILE</Text>
            <Text style={styles.heroTitle}>Welcome to Cherry Kenya</Text>
            <Text style={styles.heroSub}>
              Choose how you want to use Cherry. You can manage your settings anytime.
            </Text>
          </LinearGradient>

          <View style={styles.card}>
            <Text style={styles.label}>I am joining as a</Text>
            <View style={styles.roleRow}>
              <Pressable
                onPress={() => setRole('client')}
                style={[styles.roleCard, role === 'client' && styles.roleCardActive]}
              >
                <UserCheck size={20} color={role === 'client' ? COLORS.cherry : COLORS.muted} />
                <Text style={[styles.roleTitle, role === 'client' && { color: COLORS.cherryDark }]}>
                  Client
                </Text>
                <Text style={styles.roleDesc}>Browse & book verified companions</Text>
              </Pressable>

              <Pressable
                onPress={() => setRole('provider')}
                style={[styles.roleCard, role === 'provider' && styles.roleCardActive]}
              >
                <Sparkles size={20} color={role === 'provider' ? COLORS.cherry : COLORS.muted} />
                <Text style={[styles.roleTitle, role === 'provider' && { color: COLORS.cherryDark }]}>
                  Companion
                </Text>
                <Text style={styles.roleDesc}>Create a listing & accept bookings</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Display name</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your preferred name"
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.input}
            />

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Age (18+)</Text>
                <TextInput
                  value={ageText}
                  onChangeText={setAgeText}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Text style={styles.label}>Phone (optional)</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+254 7XX XXX XXX"
                  placeholderTextColor={COLORS.mutedSoft}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>Neighborhood / City</Text>
            <Pressable onPress={() => setShowLocations((v) => !v)} style={styles.selectBox}>
              <MapPin size={16} color={COLORS.cherry} />
              <Text style={styles.selectText}>{neighborhood}</Text>
              <Text style={styles.selectHint}>{showLocations ? 'Hide' : 'Change'}</Text>
            </Pressable>

            {showLocations && (
              <View style={styles.locationChips}>
                {KENYA_LOCATIONS.map((loc) => {
                  const active = neighborhood === loc;
                  return (
                    <Pressable
                      key={loc}
                      onPress={() => {
                        setNeighborhood(loc);
                        setShowLocations(false);
                      }}
                      style={[styles.locChip, active && styles.locChipActive]}
                    >
                      <Text style={[styles.locChipText, active && { color: COLORS.white }]}>
                        {loc}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Text style={styles.label}>Short introduction (optional)</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
              placeholder={
                role === 'provider'
                  ? 'Describe your style, hospitality preferences, and languages...'
                  : 'Share a brief introduction for companions...'
              }
              placeholderTextColor={COLORS.mutedSoft}
              style={[styles.input, styles.textArea]}
            />

            <PrimaryButton
              title={role === 'provider' ? 'Create Companion Profile' : 'Enter Cherry Marketplace'}
              onPress={() => void handleOnboarding()}
              loading={submittingProfile}
              icon={<ArrowRight size={16} color={COLORS.white} />}
              style={{ marginTop: 18 }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.topRow}>
          <CherryBrandMark size="md" showTagline />
          <View style={styles.pillBadge}>
            <ShieldCheck size={13} color={COLORS.cherryDark} />
            <Text style={styles.pillBadgeText}>Kenya · 18+</Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <Image source={require('../../assets/hero.jpg')} style={styles.heroImage} resizeMode="cover" />
          <LinearGradient
            colors={['rgba(25,19,22,0.12)', 'rgba(53,25,35,0.88)']}
            style={styles.heroOverlay}
          >
            <Text style={styles.heroKicker}>CURATED COMPANIONSHIP</Text>
            <Text style={styles.heroHeading}>Verified company across Nairobi & Kenya.</Text>
            <Text style={styles.heroSub}>
              Discreet bookings, Cherry Escrow protection, and live safety check-ins.
            </Text>
          </LinearGradient>
        </View>

        {!supabaseConfigured && (
          <View style={styles.warnCard}>
            <Text style={styles.warnTitle}>Supabase Environment Needed</Text>
            <Text style={styles.warnText}>
              Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to /mobile/.env and
              restart Expo.
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign in to continue</Text>
          <Text style={styles.cardSub}>
            Continue with Google or use your email address to access Cherry.
          </Text>

          <Pressable onPress={() => void signInWithGoogle()} style={styles.googleBtn}>
            <CheckCircle2 size={18} color={COLORS.cherry} />
            <Text style={styles.googleBtnText}>Continue with Google</Text>
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>OR USE EMAIL</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.tabRow}>
            <Pressable
              onPress={() => setAuthTab('signin')}
              style={[styles.tabBtn, authTab === 'signin' && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, authTab === 'signin' && styles.tabTextActive]}>Sign In</Text>
            </Pressable>
            <Pressable
              onPress={() => setAuthTab('signup')}
              style={[styles.tabBtn, authTab === 'signup' && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, authTab === 'signup' && styles.tabTextActive]}>Create Account</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Email address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={COLORS.mutedSoft}
            style={styles.input}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Minimum 6 characters"
            placeholderTextColor={COLORS.mutedSoft}
            style={styles.input}
          />

          <PrimaryButton
            title={authTab === 'signin' ? 'Sign In with Email' : 'Create Cherry Account'}
            onPress={() => void handleEmailAuth()}
            loading={submittingAuth}
            icon={<Mail size={16} color={COLORS.white} />}
            style={{ marginTop: 14 }}
          />
        </View>

        <View style={styles.legalFooter}>
          <Pressable onPress={() => openLegalModal('terms')}>
            <Text style={styles.legalLink}>Terms & Conditions</Text>
          </Pressable>
          <Text style={{ color: COLORS.muted }}>•</Text>
          <Pressable onPress={() => openLegalModal('guidelines')}>
            <Text style={styles.legalLink}>Community Guidelines</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 18, paddingTop: 52, paddingBottom: 36, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  pillBadgeText: { fontSize: 11, fontWeight: '700', color: COLORS.cherryDark },
  signOutPill: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  signOutText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  heroCard: {
    height: 210,
    borderRadius: RADII.xl,
    overflow: 'hidden',
    backgroundColor: COLORS.ink,
  },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    padding: 20,
  },
  heroBanner: {
    borderRadius: RADII.xl,
    padding: 22,
  },
  heroKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, color: '#FFC0D3' },
  heroHeading: { fontSize: 22, fontWeight: '700', color: COLORS.white, marginTop: 4 },
  heroTitle: { fontSize: 22, fontWeight: '700', color: COLORS.white, marginTop: 4 },
  heroSub: { fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 6, lineHeight: 18 },
  warnCard: {
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADII.md,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warnTitle: { fontSize: 13, fontWeight: '700', color: COLORS.amber },
  warnText: { fontSize: 12, color: COLORS.ink, marginTop: 4, lineHeight: 17 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  cardTitle: { fontSize: 19, fontWeight: '700', color: COLORS.ink },
  cardSub: { fontSize: 13, color: COLORS.muted, marginTop: 4, marginBottom: 14 },
  googleBtn: {
    height: 48,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: COLORS.cherryBorder,
    backgroundColor: COLORS.bgSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerLabel: { fontSize: 10, fontWeight: '700', color: COLORS.mutedSoft, letterSpacing: 1 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.md,
    padding: 4,
    marginBottom: 12,
  },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabBtnActive: { backgroundColor: COLORS.white },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  tabTextActive: { color: COLORS.cherryDark, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.ink, marginTop: 10, marginBottom: 6 },
  input: {
    height: 46,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    backgroundColor: '#FFFCFD',
    paddingHorizontal: 13,
    fontSize: 14,
    color: COLORS.ink,
  },
  textArea: { height: 86, textAlignVertical: 'top', paddingTop: 12 },
  row2: { flexDirection: 'row', gap: 10 },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  roleCard: {
    flex: 1,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    padding: 12,
    gap: 4,
    backgroundColor: COLORS.bg,
  },
  roleCardActive: { borderColor: COLORS.cherry, backgroundColor: COLORS.cherrySoft },
  roleTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  roleDesc: { fontSize: 11, color: COLORS.muted, lineHeight: 15 },
  selectBox: {
    height: 46,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    backgroundColor: '#FFFCFD',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectText: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.ink },
  selectHint: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  locationChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  locChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  locChipActive: { backgroundColor: COLORS.cherry, borderColor: COLORS.cherry },
  locChipText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  legalFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  legalLink: { fontSize: 12, fontWeight: '600', color: COLORS.cherryDark, textDecorationLine: 'underline' },
});
