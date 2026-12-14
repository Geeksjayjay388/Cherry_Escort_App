import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';
import { BookingsScreen, ExploreScreen, HomeScreen, MessagesScreen, NotificationsScreen, ProfileScreen as ClientProfileScreen } from './src/components/MarketplaceScreens';

WebBrowser.maybeCompleteAuthSession();

type Section = 'home' | 'explore' | 'bookings' | 'messages' | 'notifications' | 'profile';
type Profile = {
  id: string;
  role: 'client' | 'provider';
  display_name: string;
  email: string;
  neighborhood: string;
  city: string;
  avatar_url?: string | null;
  preferred_currency?: 'KES' | 'USD';
  account_status?: string;
  saved_provider_ids?: string[];
};
type Companion = {
  id: string;
  display_name: string;
  age: number;
  headline: string;
  short_bio: string;
  neighborhood: string;
  starting_price_kes: number;
  rating: number;
  photos: { url?: string; isPrimary?: boolean }[];
  is_online?: boolean;
  availability_label?: string;
  verification_status?: string;
  categories?: string[];
};
type Booking = {
  id: string;
  provider_name: string;
  service_title: string;
  date: string;
  status: string;
  total_amount_kes: number;
};

const C = {
  ink: '#351923',
  muted: '#806F78',
  pink: '#C13F69',
  rose: '#F7E9ED',
  paper: '#FFF8FB',
  line: '#EDE3E7',
  white: '#FFFFFF',
};
const locations = ['Westlands', 'Kilimani', 'Riverside', 'Lavington', 'Kileleshwa', 'Karen', 'Nairobi CBD', 'Mombasa', 'Kisumu', 'Nakuru'];

export default function App() {
  return <SafeAreaProvider><CherryApp /></SafeAreaProvider>;
}

function CherryApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [section, setSection] = useState<Section>('home');
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [location, setLocation] = useState(locations[0]);
  const [browseLocation, setBrowseLocation] = useState('All Kenya');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'client' | 'provider'>('client');
  const [age, setAge] = useState('18');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);

  const loadAccount = useCallback(async (currentSession: Session | null) => {
    if (!supabase || !currentSession?.user) {
      setProfile(null);
      setNeedsSetup(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const user = currentSession.user;
    const { data, error: profileError } = await supabase.from('users').select('*').eq('id', user.id).maybeSingle();
    if (profileError) {
      setError(profileError.message);
      setLoading(false);
      return;
    }
    if (!data) {
      setDisplayName(String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? ''));
      setNeedsSetup(true);
      setProfile(null);
      setLoading(false);
      return;
    }
    setProfile(data as Profile);
    setNeedsSetup(false);
    const [providerResult, bookingResult] = await Promise.all([
      supabase.from('providers').select('id,display_name,age,headline,short_bio,neighborhood,starting_price_kes,rating,photos,is_online,availability_label,verification_status,categories').eq('account_status', 'active').limit(30),
      supabase.from('bookings').select('id,provider_name,service_title,date,status,total_amount_kes').or(`client_id.eq.${user.id},provider_owner_uid.eq.${user.id}`).order('created_at', { ascending: false }).limit(30),
    ]);
    if (providerResult.error) setError(providerResult.error.message);
    else setCompanions((providerResult.data ?? []) as Companion[]);
    if (bookingResult.error) setError(bookingResult.error.message);
    else setBookings((bookingResult.data ?? []) as Booking[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      void loadAccount(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      void loadAccount(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadAccount]);

  const signIn = async () => {
    if (!supabase) return;
    if (!ageConfirmed || !legalAccepted) {
      setError('Confirm you are 18 or older and accept the terms to continue.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (Platform.OS === 'web') {
        const { error: oauthError } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin },
        });
        if (oauthError) throw oauthError;
        return;
      }

      const redirectTo = Linking.createURL('auth/callback', { scheme: 'cherry' });
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (oauthError) throw oauthError;
      if (!data.url) throw new Error('Google sign-in could not be started.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success' || !result.url) return;
      const callback = new URL(result.url);
      const code = callback.searchParams.get('code');
      const accessToken = callback.hash.match(/access_token=([^&]+)/)?.[1];
      const refreshToken = callback.hash.match(/refresh_token=([^&]+)/)?.[1];
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
      } else if (accessToken && refreshToken) {
        const { error: tokenError } = await supabase.auth.setSession({ access_token: decodeURIComponent(accessToken), refresh_token: decodeURIComponent(refreshToken) });
        if (tokenError) throw tokenError;
      } else {
        const message = callback.searchParams.get('error_description');
        throw new Error(message ? decodeURIComponent(message.replace(/\+/g, ' ')) : 'Sign-in callback did not include an authentication code.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const createProfile = async () => {
    if (!supabase || !session?.user) return;
    const cleanName = displayName.trim();
    if (!cleanName) return setError('Enter a display name to continue.');
    if (role === 'provider' && (Number(age) < 18 || Number(age) > 99)) return setError('Companion profiles are for adults 18 and over.');
    setBusy(true);
    setError('');
    const user = session.user;
    const now = new Date().toISOString();
    const initials = cleanName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
    const city = ['Westlands', 'Kilimani', 'Riverside', 'Lavington', 'Kileleshwa', 'Karen', 'Nairobi CBD'].includes(location) ? 'Nairobi, Kenya' : `${location}, Kenya`;
    const { error: userError } = await supabase.from('users').upsert({
      id: user.id, role, display_name: cleanName, email: user.email ?? '', phone: '', initials,
      avatar_url: user.user_metadata?.avatar_url ?? user.user_metadata?.picture ?? null,
      neighborhood: location, city, bio: '', age_confirmed: true, is_verified: false,
      account_status: 'active', preferred_currency: 'KES', saved_provider_ids: [], recently_viewed_ids: [], blocked_ids: [],
      privacy: { discreetBillingDescriptor: true, hideLastSeen: false, requireMutualLocationConsent: true, allowProfilePreviewToProviders: true },
      security: { twoFactorEnabled: false, loginAlerts: true, autoLockMinutes: 30 },
      trusted_contact: { name: '', phone: '' }, created_at: now, updated_at: now,
    }, { onConflict: 'id' });
    if (userError) {
      setError(userError.message);
      setBusy(false);
      return;
    }
    if (role === 'provider') {
      const { error: providerError } = await supabase.from('providers').upsert({
        id: user.id, owner_uid: user.id, display_name: cleanName, age: Number(age), headline: cleanName,
        short_bio: '', full_bio: '', neighborhood: location, city, starting_price_kes: 0, rating: 0,
        review_count: 0, profile_views: 0, is_online: false, availability_label: 'Not available', is_featured: false,
        is_discreet_portfolio: false, verification_status: 'pending', account_status: 'active',
        joined_date: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }), response_time: 'New member',
        languages: [], service_areas: [location], durations: [], boundaries: [], categories: [], photos: [], services: [], availability: [],
        cancellation_policy: '', created_at: now, updated_at: now,
      }, { onConflict: 'id' });
      if (providerError) {
        setError(providerError.message);
        setBusy(false);
        return;
      }
    }
    await loadAccount(session);
    setBusy(false);
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setSection('home');
  };

  if (!isSupabaseConfigured) {
    return <MessageScreen title="Connect Cherry to Supabase" detail="Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env.local, then restart Expo." />;
  }
  if (loading) return <LoadingScreen />;
  if (!session) return <SignInScreen
    busy={busy}
    error={error}
    ageConfirmed={ageConfirmed}
    legalAccepted={legalAccepted}
    onAgeConfirmed={setAgeConfirmed}
    onLegalAccepted={setLegalAccepted}
    onSignIn={() => void signIn()}
  />;
  if (needsSetup) return <SetupScreen name={displayName} setName={setDisplayName} location={location} setLocation={setLocation} role={role} setRole={setRole} age={age} setAge={setAge} busy={busy} error={error} onContinue={() => void createProfile()} />;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.topBar}>
        <Pressable onPress={() => setSection('home')} style={styles.brandButton} accessibilityLabel="Cherry home"><Image source={require('./assets/Cherry-Brand-Dark-Aligned.png')} style={styles.wordmark} resizeMode="contain" /></Pressable>
        <View style={styles.headerActions}>
          <Pressable onPress={() => setSection('notifications')} style={styles.headerBell} accessibilityLabel="Notifications"><View style={styles.bellShape}><View style={styles.bellClapper} /></View></Pressable>
          <Pressable style={styles.avatarButton} onPress={() => setSection('profile')} accessibilityLabel="Open profile"><View style={styles.avatar}><Text style={styles.avatarText}>{profile?.display_name?.slice(0, 1) ?? 'C'}</Text></View><Text numberOfLines={1} style={styles.headerName}>{profile?.display_name?.split(' ')[0] ?? 'Member'}</Text></Pressable>
        </View>
      </View>
      {section === 'home' && <HomeScreen profile={profile} companions={companions} bookings={bookings} error={error} search={search} setSearch={setSearch} location={browseLocation} setLocation={setBrowseLocation} onExplore={() => setSection('explore')} onRetry={() => void loadAccount(session)} />}
      {section === 'explore' && <ExploreScreen companions={companions} error={error} search={search} setSearch={setSearch} onRetry={() => void loadAccount(session)} />}
      {section === 'bookings' && <BookingsScreen bookings={bookings} />}
      {section === 'messages' && <MessagesScreen />}
      {section === 'notifications' && <NotificationsScreen />}
      {section === 'profile' && <ClientProfileScreen profile={profile} email={session.user.email ?? ''} onSignOut={() => void signOut()} savedCount={profile?.saved_provider_ids?.length ?? 0} />}
      <View style={styles.tabBar}>
        {(['home', 'explore', 'bookings', 'messages', 'profile'] as Section[]).map((tab) => <Pressable key={tab} onPress={() => setSection(tab)} style={styles.tab}><Text style={[styles.tabIcon, section === tab && styles.tabActive]}>{tab === 'home' ? '⌂' : tab === 'explore' ? '◎' : tab === 'bookings' ? '▦' : tab === 'messages' ? '◌' : '♙'}</Text><Text style={[styles.tabLabel, section === tab && styles.tabActive]}>{tab === 'home' ? 'Home' : tab === 'explore' ? 'Explore' : tab === 'bookings' ? 'Bookings' : tab === 'messages' ? 'Messages' : 'Profile'}</Text></Pressable>)}
      </View>
    </SafeAreaView>
  );
}

function LoadingScreen() {
  return <SafeAreaView style={[styles.safe, styles.center]}><Image source={require('./assets/cherry.png')} style={styles.loaderCherry} /><ActivityIndicator color={C.pink} size="large" /><Text style={styles.muted}>Getting your Cherry account ready…</Text></SafeAreaView>;
}

function MessageScreen({ title, detail }: { title: string; detail: string }) {
  return <SafeAreaView style={[styles.safe, styles.center, { padding: 28 }]}><Image source={require('./assets/cherry.png')} style={styles.loaderCherry} /><Text style={styles.title}>{title}</Text><Text style={[styles.muted, { textAlign: 'center' }]}>{detail}</Text></SafeAreaView>;
}

function SignInScreen({
  busy,
  error,
  ageConfirmed,
  legalAccepted,
  onAgeConfirmed,
  onLegalAccepted,
  onSignIn,
}: {
  busy: boolean;
  error: string;
  ageConfirmed: boolean;
  legalAccepted: boolean;
  onAgeConfirmed: (checked: boolean) => void;
  onLegalAccepted: (checked: boolean) => void;
  onSignIn: () => void;
}) {
  return (
    <SafeAreaView style={styles.authSafe}>
      <View style={styles.authBackground}>
        <Image source={require('./assets/landing-hero.webp')} resizeMode="cover" style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['rgba(37,19,31,0.84)', 'rgba(37,19,31,0.68)', 'rgba(37,19,31,0.94)']}
          locations={[0, 0.42, 1]}
          style={StyleSheet.absoluteFill}
        />
        <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
          <View style={styles.authHeader}>
            <Image source={require('./assets/Cherry-Brand-Aligned.png')} style={styles.signInBrand} resizeMode="contain" />
            <View style={styles.kenyaBadge}><Text style={styles.kenyaBadgeText}>⌖  Across Kenya</Text></View>
          </View>

          <View style={styles.authHero}>
            <Text style={styles.authEyebrow}>KENYA · VERIFIED 18+ COMPANIONSHIP · KES &amp; USD</Text>
            <Text style={styles.authTitle}>Curated company for unforgettable evenings across <Text style={styles.authTitleAccent}>Kenya.</Text></Text>
            <Text style={styles.authDescription}>Discover thoughtful company, private chat, and bookings across Kenya, built around discretion, consent, and effortless discovery.</Text>
            <View style={styles.authFeatures}>
              <View style={styles.authFeature}><Text style={styles.authFeatureTitle}>Nearby discovery</Text><Text style={styles.authFeatureCopy}>Explore across Kenya</Text></View>
              <View style={styles.authFeature}><Text style={styles.authFeatureTitle}>Private chat</Text><Text style={styles.authFeatureCopy}>Connect discreetly</Text></View>
              <View style={styles.authFeature}><Text style={styles.authFeatureTitle}>KES & USD</Text><Text style={styles.authFeatureCopy}>Choose your currency</Text></View>
            </View>
          </View>

          <View style={styles.authActions}>
            <ConsentRow
              checked={ageConfirmed}
              onPress={() => onAgeConfirmed(!ageConfirmed)}
              text="I confirm that I am 18 years of age or older and agree to Cherry’s community standards of mutual respect and discretion."
            />
            <ConsentRow
              checked={legalAccepted}
              onPress={() => onLegalAccepted(!legalAccepted)}
              text="I agree to Cherry’s Terms & Conditions and Community Guidelines."
            />
            {error ? <Text style={styles.authError}>{error}</Text> : null}
            <Pressable
              onPress={onSignIn}
              disabled={busy}
              style={[styles.authButton, busy && { opacity: 0.72 }]}
            >
              {busy ? <ActivityIndicator color={C.white} /> : <Text style={styles.authButtonText}>Sign in or Sign up with Google  →</Text>}
            </Pressable>
            <Text style={styles.authFootnote}>Cherry is for adults 18+ · Consent and mutual respect are required.</Text>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function ConsentRow({ checked, onPress, text }: { checked: boolean; onPress: () => void; text: string }) {
  return (
    <Pressable onPress={onPress} style={styles.consentRow} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[styles.consentBox, checked && styles.consentBoxChecked]}>
        {checked ? <Text style={styles.consentCheck}>✓</Text> : null}
      </View>
      <Text style={styles.consentText}>{text}</Text>
    </Pressable>
  );
}

function SetupScreen(props: { name: string; setName: (v: string) => void; location: string; setLocation: (v: string) => void; role: 'client' | 'provider'; setRole: (v: 'client' | 'provider') => void; age: string; setAge: (v: string) => void; busy: boolean; error: string; onContinue: () => void }) {
  const idx = locations.indexOf(props.location);
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.formPage}>
    <Image source={require('./assets/Cherry-Brand-Dark-Aligned.png')} style={styles.formBrand} resizeMode="contain" />
    <Text style={styles.eyebrow}>PROFILE SETUP</Text><Text style={styles.title}>Join Cherry</Text>
    <Text style={styles.muted}>Choose your account type and complete your profile.</Text>
    <View style={styles.roleRow}>{(['client', 'provider'] as const).map((value) => <Pressable key={value} onPress={() => props.setRole(value)} style={[styles.roleCard, props.role === value && styles.roleSelected]}><Text style={styles.roleTitle}>{value === 'client' ? 'Client' : 'Companion'}</Text><Text style={styles.mutedSmall}>{value === 'client' ? 'Discover and book' : 'Create a companion profile'}</Text></Pressable>)}</View>
    <Text style={styles.label}>Display name</Text><TextInput value={props.name} onChangeText={props.setName} placeholder="Your name" style={styles.input} />
    {props.role === 'provider' && <><Text style={styles.label}>Age (18+)</Text><TextInput value={props.age} onChangeText={props.setAge} keyboardType="number-pad" style={styles.input} /></>}
    <Text style={styles.label}>City or area</Text><View style={styles.locationRow}><Pressable onPress={() => props.setLocation(locations[(idx + locations.length - 1) % locations.length])} style={styles.stepper}><Text style={styles.stepperText}>‹</Text></Pressable><Text style={styles.locationText}>{props.location}</Text><Pressable onPress={() => props.setLocation(locations[(idx + 1) % locations.length])} style={styles.stepper}><Text style={styles.stepperText}>›</Text></Pressable></View>
    {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
    <Pressable onPress={props.onContinue} disabled={props.busy} style={styles.primaryButton}>{props.busy ? <ActivityIndicator color="white" /> : <Text style={styles.primaryLabel}>Create Cherry profile</Text>}</Pressable>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.paper }, center: { alignItems: 'center', justifyContent: 'center' },
  authSafe: { flex: 1, backgroundColor: '#25131F' }, authBackground: { flex: 1 },
  authContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, justifyContent: 'space-between' },
  authHeader: { minHeight: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  signInBrand: { width: 143, height: 68 }, kenyaBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.12)' }, kenyaBadgeText: { color: C.white, fontSize: 11, fontWeight: '600' },
  authHero: { marginTop: 30 }, authEyebrow: { color: '#FF9FBE', fontSize: 10, fontWeight: '800', letterSpacing: 1.4, lineHeight: 16, marginBottom: 13 },
  authTitle: { maxWidth: 520, color: C.white, fontSize: 38, lineHeight: 43, fontWeight: '800', letterSpacing: -1.2 }, authTitleAccent: { color: '#FF9FBE', fontFamily: 'Georgia', fontStyle: 'italic', fontWeight: '500' },
  authDescription: { color: 'rgba(255,255,255,0.84)', fontSize: 14, lineHeight: 21, marginTop: 15, maxWidth: 500 },
  authFeatures: { flexDirection: 'row', gap: 8, marginTop: 20 }, authFeature: { flex: 1, minHeight: 64, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.17)', backgroundColor: 'rgba(255,255,255,0.09)' }, authFeatureTitle: { color: C.white, fontSize: 10, fontWeight: '700' }, authFeatureCopy: { color: 'rgba(255,255,255,0.68)', fontSize: 9, marginTop: 4 },
  authActions: { gap: 10, marginTop: 28 }, consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 3 }, consentBox: { width: 19, height: 19, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center', marginTop: 1 }, consentBoxChecked: { borderColor: C.pink, backgroundColor: '#F42E85' }, consentCheck: { color: C.white, fontSize: 13, lineHeight: 17, fontWeight: '800' }, consentText: { flex: 1, color: 'rgba(255,255,255,0.84)', fontSize: 11, lineHeight: 17 },
  authButton: { minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: '#C13F69', paddingHorizontal: 18, marginTop: 4 }, authButtonText: { color: C.white, fontSize: 14, fontWeight: '800', textAlign: 'center' }, authFootnote: { color: 'rgba(255,255,255,0.55)', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 2 }, authError: { color: C.white, backgroundColor: 'rgba(119,24,55,0.82)', borderColor: 'rgba(255,255,255,0.18)', borderWidth: 1, padding: 12, borderRadius: 12, fontSize: 12, lineHeight: 18 },
  topBar: { minHeight: 66, paddingHorizontal: 15, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brandButton: { flexShrink: 1 }, wordmark: { width: 124, height: 48 }, headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7 }, headerBell: { height: 38, width: 36, alignItems: 'center', justifyContent: 'center' }, bellShape: { width: 15, height: 16, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.7, borderBottomWidth: 2.5, borderColor: '#514958', borderBottomLeftRadius: 5, borderBottomRightRadius: 5 }, bellClapper: { position: 'absolute', bottom: -5, left: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: '#514958' }, avatarButton: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 96 }, headerName: { maxWidth: 50, color: '#553744', fontSize: 10, fontWeight: '700' }, formBrand: { width: 150, height: 84, marginBottom: 18 },
  loaderCherry: { width: 80, height: 80, marginBottom: 12 }, avatar: { width: 38, height: 38, borderRadius: 20, backgroundColor: C.rose, alignItems: 'center', justifyContent: 'center' }, avatarText: { color: C.pink, fontWeight: '700', fontSize: 17 },
  page: { padding: 20, paddingBottom: 32 }, formPage: { padding: 24, paddingTop: 38, paddingBottom: 50 }, eyebrow: { color: C.pink, fontSize: 11, fontWeight: '800', letterSpacing: 1.8, marginBottom: 12 }, title: { color: C.ink, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.8, marginBottom: 8 }, muted: { color: C.muted, fontSize: 14, lineHeight: 21 }, mutedSmall: { color: C.muted, fontSize: 12, marginTop: 4 },
  sectionHeading: { marginTop: 30, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, sectionTitle: { fontSize: 19, color: C.ink, fontWeight: '700' }, empty: { backgroundColor: C.white, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 20, color: C.muted, marginTop: 18 },
  personCard: { backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.line, overflow: 'hidden', marginBottom: 15 }, personImage: { width: '100%', height: 220, backgroundColor: C.rose }, imagePlaceholder: { alignItems: 'center', justifyContent: 'center' }, personInfo: { padding: 16 }, personName: { color: C.ink, fontSize: 17, fontWeight: '700' }, personBio: { color: C.muted, fontSize: 13, lineHeight: 19, marginTop: 10 }, price: { color: C.pink, fontSize: 13, fontWeight: '700', marginTop: 12 },
  bookingCard: { padding: 17, backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, marginTop: 12 }, profileCard: { padding: 20, backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, marginTop: 14, gap: 8 },
  tabBar: { flexDirection: 'row', backgroundColor: 'rgba(255,252,253,.98)', borderTopWidth: 1, borderColor: C.line, paddingTop: 7, paddingBottom: 8 }, tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 2 }, tabIcon: { color: C.muted, fontSize: 19, lineHeight: 22 }, tabLabel: { color: C.muted, fontSize: 9, fontWeight: '600' }, tabActive: { color: C.pink, fontWeight: '800' },
  primaryButton: { minHeight: 52, backgroundColor: C.pink, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 18 }, primaryLabel: { color: C.white, fontSize: 15, fontWeight: '700' }, secondaryButton: { marginTop: 20, minHeight: 48, borderRadius: 14, borderColor: C.line, borderWidth: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.white }, secondaryLabel: { color: C.ink, fontWeight: '700' },
  error: { color: '#B4233F', backgroundColor: '#FFF0F2', padding: 12, borderRadius: 12, marginTop: 12, fontSize: 13 }, roleRow: { flexDirection: 'row', gap: 10, marginTop: 24, marginBottom: 18 }, roleCard: { flex: 1, padding: 14, borderRadius: 15, borderWidth: 1, borderColor: C.line, backgroundColor: C.white }, roleSelected: { borderColor: C.pink, backgroundColor: C.rose }, roleTitle: { fontWeight: '700', color: C.ink }, label: { color: C.ink, fontWeight: '600', fontSize: 13, marginTop: 16, marginBottom: 7 }, input: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 13, height: 48, paddingHorizontal: 13, color: C.ink }, locationRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 13, height: 48 }, stepper: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }, stepperText: { color: C.pink, fontSize: 26 }, locationText: { flex: 1, textAlign: 'center', color: C.ink, fontWeight: '600' },
});
