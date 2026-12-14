import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Check, MapPin, ShieldCheck, Sparkles, User } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { KENYA_LOCATIONS } from '../services/marketplaceData';
import { C, CherryLoadingScreen, GoogleGIcon, triggerImpactHaptic } from '../components/CherryUI';

export function AuthExperienceScreen() {
  const {
    firebaseUser,
    needsOnboarding,
    onboardingSaving,
    googleOAuthInitializing,
    openGoogleOAuthSheet,
    openLegalModal,
    completeOnboarding,
    logout,
  } = useCherry();

  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [authError, setAuthError] = useState('');

  // Onboarding state
  const [role, setRole] = useState<'client' | 'provider'>('client');
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [neighborhood, setNeighborhood] = useState<string>('Westlands');
  const [age, setAge] = useState('24');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [onboardError, setOnboardError] = useState('');

  if (onboardingSaving) {
    return <CherryLoadingScreen message="Creating your Cherry profile…" />;
  }

  // STEP 2: ONBOARDING
  if (firebaseUser && needsOnboarding) {
    const handleComplete = async () => {
      setOnboardError('');
      const cleanName = displayName.trim() || firebaseUser.displayName || '';
      if (!cleanName) {
        setOnboardError('Enter your display name to continue.');
        return;
      }
      const parsedAge = Number(age);
      if (role === 'provider' && (Number.isNaN(parsedAge) || parsedAge < 18 || parsedAge > 99)) {
        setOnboardError('Companions must be 18 years or older.');
        return;
      }
      triggerImpactHaptic();
      await completeOnboarding({
        role,
        displayName: cleanName,
        neighborhood,
        age: Number.isNaN(parsedAge) ? 24 : parsedAge,
        phone,
        bio,
      });
    };

    return (
      <SafeAreaView style={styles.onboardSafe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.onboardScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.onboardHeader}>
              <Image
                source={require('../../assets/Cherry-Brand-Dark-Aligned.png')}
                style={styles.onboardWordmark}
                resizeMode="contain"
              />
              <Pressable onPress={() => void logout()} style={styles.switchAcctBtn}>
                <Text style={styles.switchAcctText}>Sign out</Text>
              </Pressable>
            </View>

            <View style={styles.stepPill}>
              <ShieldCheck size={13} color={C.roseDark} />
              <Text style={styles.stepPillText}>STEP 2 OF 2 · COMPLETE YOUR PROFILE</Text>
            </View>

            <Text style={styles.onboardTitle}>Welcome to Cherry Kenya</Text>
            <Text style={styles.onboardSubtitle}>
              Signed in as <Text style={{ fontWeight: '700', color: C.ink }}>{firebaseUser.email}</Text>. Choose how you want to use Cherry.
            </Text>

            {/* Role Cards */}
            <View style={styles.roleRow}>
              <Pressable
                onPress={() => setRole('client')}
                style={[styles.roleCard, role === 'client' && styles.roleCardActive]}
              >
                <View style={[styles.roleIcon, role === 'client' && styles.roleIconActive]}>
                  <User size={18} color={role === 'client' ? '#FFFFFF' : C.ink} />
                </View>
                <Text style={styles.roleTitle}>Client</Text>
                <Text style={styles.roleDesc}>Discover verified companions, chat, and book in KES / USD.</Text>
              </Pressable>

              <Pressable
                onPress={() => setRole('provider')}
                style={[styles.roleCard, role === 'provider' && styles.roleCardActive]}
              >
                <View style={[styles.roleIcon, role === 'provider' && styles.roleIconActive]}>
                  <Sparkles size={18} color={role === 'provider' ? '#FFFFFF' : C.ink} />
                </View>
                <Text style={styles.roleTitle}>Companion</Text>
                <Text style={styles.roleDesc}>Create a companion portfolio, accept bookings, and receive escrow payouts.</Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Display Name</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your preferred name on Cherry"
              placeholderTextColor="#9A8991"
              style={styles.fieldInput}
            />

            {role === 'provider' && (
              <>
                <Text style={styles.fieldLabel}>Age (18+ required)</Text>
                <TextInput
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.fieldInput}
                />
              </>
            )}

            <Text style={styles.fieldLabel}>Kenya City / Neighborhood</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.locChipsRow}
            >
              {KENYA_LOCATIONS.map((loc) => {
                const active = neighborhood === loc;
                return (
                  <Pressable
                    key={loc}
                    onPress={() => setNeighborhood(loc)}
                    style={[styles.locChip, active && styles.locChipActive]}
                  >
                    <Text style={[styles.locChipText, active && { color: '#FFFFFF' }]}>{loc}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.fieldLabel}>Phone number (optional for M-Pesa / safety)</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+254 7XX XXX XXX"
              placeholderTextColor="#9A8991"
              style={styles.fieldInput}
            />

            <Text style={styles.fieldLabel}>Short bio (optional)</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              placeholder="Share your vibe, hospitality interests, or preferred neighborhoods..."
              placeholderTextColor="#9A8991"
              style={styles.fieldTextarea}
            />

            {onboardError ? <Text style={styles.onboardErr}>{onboardError}</Text> : null}

            <Pressable onPress={() => void handleComplete()} style={styles.createBtn}>
              <Text style={styles.createBtnText}>Create Cherry account &amp; continue</Text>
              <ArrowRight size={17} color="#FFFFFF" />
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // STEP 1: DARK HERO LANDING & DROP-UP AUTH TRIGGER
  const handleGooglePress = () => {
    setAuthError('');
    if (!ageConfirmed || !legalAccepted) {
      setAuthError('Confirm you are 18+ and accept the Terms & Community Guidelines first.');
      return;
    }
    triggerImpactHaptic();
    void openGoogleOAuthSheet();
  };

  return (
    <View style={styles.heroContainer}>
      <Image
        source={require('../../assets/landing-hero.webp')}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(37,19,31,0.82)', 'rgba(37,19,31,0.68)', 'rgba(29,15,24,0.94)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.heroSafe}>
        <ScrollView
          contentContainerStyle={styles.heroScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Brand Header */}
          <View style={styles.heroHeader}>
            <Image
              source={require('../../assets/Cherry-Brand-Aligned.png')}
              style={styles.heroLogo}
              resizeMode="contain"
            />
            <View style={styles.kenyaBadge}>
              <MapPin size={12} color="#FF9FBE" />
              <Text style={styles.kenyaBadgeText}>Across Kenya</Text>
            </View>
          </View>

          {/* Editorial Hero Headline */}
          <View style={styles.heroMain}>
            <Text style={styles.heroEyebrow}>
              KENYA · VERIFIED 18+ COMPANIONSHIP · KES &amp; USD
            </Text>
            <Text style={styles.heroTitle}>
              Curated company for unforgettable evenings across{' '}
              <Text style={styles.heroTitleItalic}>Kenya.</Text>
            </Text>
            <Text style={styles.heroDesc}>
              Discover thoughtful company, private chat, and bookings across Kenya, built around
              discretion, consent, and effortless discovery.
            </Text>

            {/* 3 Feature Mini Cards */}
            <View style={styles.featureGrid}>
              <View style={styles.featureCard}>
                <Text style={styles.featureTitle}>Nearby discovery</Text>
                <Text style={styles.featureSub}>Explore across Kenya</Text>
              </View>
              <View style={styles.featureCard}>
                <Text style={styles.featureTitle}>Private chat</Text>
                <Text style={styles.featureSub}>Connect discreetly</Text>
              </View>
              <View style={styles.featureCard}>
                <Text style={styles.featureTitle}>KES &amp; USD</Text>
                <Text style={styles.featureSub}>Choose your currency</Text>
              </View>
            </View>
          </View>

          {/* Consent Checkboxes + Sign In with Google G CTA */}
          <View style={styles.actionStack}>
            <Pressable
              onPress={() => {
                setAuthError('');
                setAgeConfirmed((v) => !v);
              }}
              style={styles.consentRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ageConfirmed }}
            >
              <View style={[styles.checkBox, ageConfirmed && styles.checkBoxChecked]}>
                {ageConfirmed ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
              <Text style={styles.consentText}>
                I confirm that I am 18 years of age or older and agree to Cherry’s community standards
                of mutual respect and discretion.
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setAuthError('');
                setLegalAccepted((v) => !v);
              }}
              style={styles.consentRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: legalAccepted }}
            >
              <View style={[styles.checkBox, legalAccepted && styles.checkBoxChecked]}>
                {legalAccepted ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
              <Text style={styles.consentText}>
                I agree to Cherry’s{' '}
                <Text
                  onPress={(e) => {
                    e.stopPropagation();
                    openLegalModal('terms');
                  }}
                  style={styles.legalLink}
                >
                  Terms &amp; Conditions
                </Text>{' '}
                and{' '}
                <Text
                  onPress={(e) => {
                    e.stopPropagation();
                    openLegalModal('guidelines');
                  }}
                  style={styles.legalLink}
                >
                  Community Guidelines
                </Text>
                .
              </Text>
            </Pressable>

            {authError ? <Text style={styles.authErrorBox}>{authError}</Text> : null}

            <Pressable
              onPress={handleGooglePress}
              disabled={googleOAuthInitializing}
              style={[
                styles.googleBtn,
                (!ageConfirmed || !legalAccepted) && styles.googleBtnDim,
              ]}
            >
              {googleOAuthInitializing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <View style={styles.googleIconBubble}>
                    <GoogleGIcon size={18} />
                  </View>
                  <Text style={styles.googleBtnText}>Sign in or Sign up with Google</Text>
                  <ArrowRight size={17} color="#FFFFFF" />
                </>
              )}
            </Pressable>

            <Text style={styles.footnote}>
              Cherry is for adults 18+ · Consent and mutual respect are required.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  heroContainer: {
    flex: 1,
    backgroundColor: '#25131F',
  },
  heroSafe: {
    flex: 1,
  },
  heroScroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 24,
    justifyContent: 'space-between',
    gap: 24,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLogo: {
    width: 140,
    height: 60,
  },
  kenyaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  kenyaBadgeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  heroMain: {
    marginTop: 12,
  },
  heroEyebrow: {
    color: '#FF9FBE',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 12,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 36,
    lineHeight: 41,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  heroTitleItalic: {
    color: '#FF9FBE',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontStyle: 'italic',
    fontWeight: '600',
  },
  heroDesc: {
    marginTop: 14,
    color: 'rgba(255,255,255,0.84)',
    fontSize: 14,
    lineHeight: 21,
  },
  featureGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 20,
  },
  featureCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.09)',
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  featureTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  featureSub: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 10,
    marginTop: 3,
  },
  actionStack: {
    gap: 11,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkBoxChecked: {
    borderColor: '#F42E85',
    backgroundColor: '#F42E85',
  },
  consentText: {
    flex: 1,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11.5,
    lineHeight: 17,
  },
  legalLink: {
    color: '#FF9FBE',
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  authErrorBox: {
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(254, 205, 211, 0.35)',
    color: '#FFFFFF',
    fontSize: 12,
    padding: 11,
    borderRadius: 12,
  },
  googleBtn: {
    marginTop: 4,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#C13F69',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  googleBtnDim: {
    opacity: 0.65,
  },
  googleIconBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  footnote: {
    textAlign: 'center',
    color: 'rgba(255,255,255,0.58)',
    fontSize: 10.5,
    marginTop: 2,
  },
  onboardSafe: {
    flex: 1,
    backgroundColor: C.bg,
  },
  onboardScroll: {
    padding: 20,
    paddingBottom: 42,
  },
  onboardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  onboardWordmark: {
    width: 132,
    height: 50,
  },
  switchAcctBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
  },
  switchAcctText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.ink2,
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#FCE7EF',
    marginBottom: 10,
  },
  stepPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: C.roseDark,
    letterSpacing: 0.8,
  },
  onboardTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: C.ink,
    letterSpacing: -0.5,
  },
  onboardSubtitle: {
    fontSize: 13.5,
    color: C.muted,
    marginTop: 4,
    lineHeight: 19,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    marginBottom: 8,
  },
  roleCard: {
    flex: 1,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    gap: 6,
  },
  roleCardActive: {
    borderColor: C.roseBright,
    backgroundColor: '#FFF4F8',
  },
  roleIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F5ECF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconActive: {
    backgroundColor: C.roseButton,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: C.ink,
  },
  roleDesc: {
    fontSize: 11.5,
    color: C.muted,
    lineHeight: 16,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.ink,
    marginTop: 14,
    marginBottom: 6,
  },
  fieldInput: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    fontSize: 14,
    color: C.ink,
  },
  fieldTextarea: {
    minHeight: 82,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    padding: 12,
    fontSize: 13.5,
    color: C.ink,
  },
  locChipsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  locChip: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  locChipActive: {
    backgroundColor: C.ink,
    borderColor: C.ink,
  },
  locChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.ink2,
  },
  onboardErr: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    color: '#BE123C',
    fontSize: 12.5,
  },
  createBtn: {
    marginTop: 22,
    height: 52,
    borderRadius: 16,
    backgroundColor: C.roseButton,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
