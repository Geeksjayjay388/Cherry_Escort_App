import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const C = {
  ink: '#351923', dark: '#25131F', muted: '#806F78', pink: '#C13F69', rose: '#F7E9ED',
  paper: '#FFF8FB', line: '#EDE3E7', white: '#FFFFFF', soft: '#FAF4F6', green: '#16845B',
};

export type CompanionCardData = {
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

export type BookingCardData = {
  id: string;
  provider_name: string;
  service_title: string;
  date: string;
  status: string;
  total_amount_kes: number;
};

type ProfileData = {
  display_name: string;
  neighborhood: string;
  city: string;
  role: 'client' | 'provider';
  avatar_url?: string | null;
  preferred_currency?: 'KES' | 'USD';
  saved_provider_ids?: string[];
};

export function HomeScreen({ profile, companions, bookings, error, search, setSearch, location, setLocation, onExplore, onRetry }: {
  profile: ProfileData | null;
  companions: CompanionCardData[];
  bookings: BookingCardData[];
  error: string;
  search: string;
  setSearch: (value: string) => void;
  location: string;
  setLocation: (value: string) => void;
  onExplore: () => void;
  onRetry: () => void;
}) {
  const firstName = profile?.display_name?.split(' ')[0] || 'Member';
  const available = companions.filter((person) => person.is_online).length;
  const nextBooking = bookings.find((booking) => ['pending', 'accepted', 'confirmed', 'in_progress'].includes(booking.status));
  const areas = ['All Kenya', 'Westlands', 'Kilimani', 'Mombasa'];

  return <ScrollView style={styles.screen} contentContainerStyle={styles.homePage} showsVerticalScrollIndicator={false}>
    <View style={styles.hero}>
      <Image source={require('../../assets/landing-hero.webp')} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(37,19,31,.24)', 'rgba(37,19,31,.48)', 'rgba(37,19,31,.88)']} locations={[0, .42, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.heroContent}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.heroPills}>
          <Pressable style={styles.heroPill} onPress={() => setLocation(areas[(areas.indexOf(location) + 1) % areas.length])}><Text style={styles.heroPillIcon}>⌖</Text><Text style={styles.heroPillText}>{location}</Text><Text style={styles.heroPillIcon}>⌄</Text></Pressable>
          <Pressable style={styles.heroPill} onPress={() => setLocation(location === 'All Kenya' ? 'Westlands' : 'All Kenya')}><Text style={styles.heroPillIcon}>⌖</Text><Text style={styles.heroPillText}>{location === 'All Kenya' ? 'Nairobi' : 'Across Kenya'}</Text></Pressable>
          <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.heroPillText}>{available} available nearby</Text></View>
        </ScrollView>

        <View style={styles.heroCopy}>
          <Text style={styles.heroEyebrow}>GOOD EVENING, {firstName.toUpperCase()}</Text>
          <Text style={styles.heroTitle}>Make tonight{'\n'}a little brighter.</Text>
          <Text style={styles.heroDescription}>Meet interesting people for the moments worth making time for.</Text>
        </View>

        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput value={search} onChangeText={setSearch} onSubmitEditing={onExplore} placeholder="Search Westlands, Kilimani, name, or occasion..." placeholderTextColor="#8A7280" returnKeyType="search" style={styles.searchInput} />
          <Pressable onPress={onExplore} style={styles.searchButton}><Text style={styles.searchButtonText}>Explore</Text></Pressable>
        </View>
      </View>
    </View>

    {nextBooking ? <Pressable onPress={onExplore} style={styles.nextBooking}>
      <View style={styles.calendarBadge}><Text style={styles.calendarGlyph}>▦</Text></View>
      <View style={styles.nextBookingCopy}>
        <Text numberOfLines={1} style={styles.nextBookingTitle}>Next engagement: {nextBooking.provider_name || 'Cherry companion'} · {nextBooking.service_title || 'Companion session'}</Text>
        <Text numberOfLines={1} style={styles.nextBookingMeta}>{dateLabel(nextBooking.date)} · <Text style={statusColor(nextBooking.status)}>{statusLabel(nextBooking.status)}</Text></Text>
      </View>
      <Text style={styles.nextBookingArrow}>›</Text>
    </Pressable> : null}

    <View style={styles.sectionHeader}>
      <View style={styles.flexOne}>
        <Text style={styles.eyebrow}>HANDPICKED · LIVE ACROSS KENYA</Text>
        <Text style={styles.sectionTitle}>Companions near you</Text>
        <Text style={styles.sectionSubtitle}>Curated profiles around {location} with direct chat and protected bookings.</Text>
      </View>
      <Pressable onPress={onExplore} style={styles.textLink}><Text style={styles.textLinkLabel}>Explore →</Text></Pressable>
    </View>

    {error ? <Pressable onPress={onRetry} style={styles.errorBanner}><Text style={styles.errorText}>{error} · Tap to retry</Text></Pressable> : null}
    {!companions.length && !error ? <EmptyCard title="Good company is on its way" detail="We’re refreshing the Cherry collection. Check back soon." /> : null}
    {companions.length > 0 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.companionRail}>
      {companions.slice(0, 8).map((person) => <CompanionCard key={person.id} person={person} compact />)}
    </ScrollView> : null}
    <View style={styles.homeFootnote}><Text style={styles.homeFootnoteText}>18+ only · Discretion, consent, and good company.</Text></View>
  </ScrollView>;
}

export function ExploreScreen({ companions, error, search, setSearch, onRetry }: {
  companions: CompanionCardData[];
  error: string;
  search: string;
  setSearch: (value: string) => void;
  onRetry: () => void;
}) {
  const [filter, setFilter] = useState('All');
  const categories = ['All', 'Fine Dining', 'Galas & Events', 'Art & Culture', 'Safari & Sunset', 'Travel Companion'];
  const shown = useMemo(() => companions.filter((person) => {
    const query = search.trim().toLowerCase();
    if (query && ![person.display_name, person.neighborhood, person.headline, person.short_bio].join(' ').toLowerCase().includes(query)) return false;
    if (filter === 'Available' && !person.is_online) return false;
    if (filter === 'Verified' && person.verification_status !== 'verified') return false;
    if (filter !== 'All' && !['Available', 'Verified'].includes(filter) && !(person.categories ?? []).includes(filter)) return false;
    return true;
  }), [companions, filter, search]);

  return <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.pageHeading}><Text style={styles.eyebrow}>YOUR NEXT GOOD MOMENT</Text><Text style={styles.pageTitle}>Explore Cherry</Text><Text style={styles.sectionSubtitle}>Meet thoughtful company across Kenya.</Text></View>
    <View style={styles.exploreSearch}><Text style={styles.searchIconDark}>⌕</Text><TextInput value={search} onChangeText={setSearch} placeholder="Name, area, or occasion" placeholderTextColor={C.muted} style={styles.exploreInput} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRail}>
      {categories.map((item) => <FilterChip key={item} label={item} active={filter === item} onPress={() => setFilter(item)} />)}
      <FilterChip label="Available" active={filter === 'Available'} onPress={() => setFilter(filter === 'Available' ? 'All' : 'Available')} />
      <FilterChip label="Verified" active={filter === 'Verified'} onPress={() => setFilter(filter === 'Verified' ? 'All' : 'Verified')} />
    </ScrollView>
    <View style={styles.resultsHeader}><Text style={styles.sectionTitle}>Companions</Text><Text style={styles.resultCount}>{shown.length} profiles</Text></View>
    {error ? <Pressable onPress={onRetry} style={styles.errorBanner}><Text style={styles.errorText}>{error} · Tap to retry</Text></Pressable> : null}
    {!shown.length && !error ? <EmptyCard title="No profiles match yet" detail="Try another area, name, or category." /> : shown.map((person) => <CompanionCard key={person.id} person={person} />)}
  </ScrollView>;
}

export function BookingsScreen({ bookings }: { bookings: BookingCardData[] }) {
  const [tab, setTab] = useState('Upcoming');
  const tabs = ['Upcoming', 'Pending', 'Completed', 'Cancelled'];
  const filtered = bookings.filter((booking) => {
    if (tab === 'Upcoming') return ['accepted', 'confirmed', 'in_progress'].includes(booking.status);
    if (tab === 'Pending') return booking.status === 'pending';
    if (tab === 'Completed') return booking.status === 'completed';
    return ['cancelled', 'rejected'].includes(booking.status);
  });
  return <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.pageHeading}><Text style={styles.eyebrow}>YOUR PLANS</Text><Text style={styles.pageTitle}>My bookings</Text><Text style={styles.sectionSubtitle}>Your upcoming plans and past engagements, all in one place.</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bookingTabs}>
      {tabs.map((item) => <Pressable key={item} onPress={() => setTab(item)} style={[styles.bookingTab, tab === item && styles.bookingTabActive]}><Text style={[styles.bookingTabText, tab === item && styles.bookingTabTextActive]}>{item} ({bookings.filter((b) => item === 'Upcoming' ? ['accepted', 'confirmed', 'in_progress'].includes(b.status) : item === 'Pending' ? b.status === 'pending' : item === 'Completed' ? b.status === 'completed' : ['cancelled', 'rejected'].includes(b.status)).length})</Text></Pressable>)}
    </ScrollView>
    {!filtered.length ? <EmptyCard title={`No ${tab.toLowerCase()} bookings`} detail={tab === 'Pending' ? 'Requests awaiting companion confirmation will appear here.' : 'Explore companions across Kenya to plan your next evening.'} /> : filtered.map((booking) => <View key={booking.id} style={styles.bookingCard}>
      <View style={styles.bookingCardTop}><View style={styles.calendarBadge}><Text style={styles.calendarGlyph}>▦</Text></View><View style={styles.nextBookingCopy}><Text style={styles.bookingName}>{booking.provider_name || 'Cherry companion'}</Text><Text style={styles.bookingService}>{booking.service_title || 'Companion session'}</Text></View><Text style={[styles.statusPill, statusColor(booking.status)]}>{statusLabel(booking.status)}</Text></View>
      <View style={styles.bookingDivider} /><View style={styles.bookingDetails}><Text style={styles.bookingMeta}>◷  {dateLabel(booking.date)}</Text><Text style={styles.bookingAmount}>KSh {Number(booking.total_amount_kes || 0).toLocaleString()}</Text></View>
    </View>)}
  </ScrollView>;
}

export function MessagesScreen() {
  const [search, setSearch] = useState('');
  return <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.pageHeading}><Text style={styles.eyebrow}>PRIVATE, DIRECT, DISCREET</Text><Text style={styles.pageTitle}>Messages</Text><Text style={styles.sectionSubtitle}>Your conversations with Cherry companions.</Text></View>
    <View style={styles.exploreSearch}><Text style={styles.searchIconDark}>⌕</Text><TextInput value={search} onChangeText={setSearch} placeholder="Search conversations" placeholderTextColor={C.muted} style={styles.exploreInput} /></View>
    <View style={styles.messagePrivacy}><View style={styles.messageLock}><Text style={styles.messageLockGlyph}>◇</Text></View><View style={styles.flexOne}><Text style={styles.messagePrivacyTitle}>Private by design</Text><Text style={styles.messagePrivacyCopy}>Keep plans and conversations in one discreet place.</Text></View></View>
    <EmptyCard title={search ? 'No matching conversations' : 'Your inbox is ready'} detail={search ? 'Try another name or search term.' : 'When you start a conversation, it will appear here.'} />
  </ScrollView>;
}

export function NotificationsScreen() {
  return <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.pageHeading}><Text style={styles.eyebrow}>ACCOUNT UPDATES</Text><Text style={styles.pageTitle}>Notifications</Text><Text style={styles.sectionSubtitle}>Booking updates and important Cherry news.</Text></View>
    <EmptyCard title="You’re all caught up" detail="New booking and account updates will appear here." />
  </ScrollView>;
}

export function ProfileScreen({ profile, email, onSignOut, savedCount }: { profile: ProfileData | null; email: string; onSignOut: () => void; savedCount: number }) {
  return <ScrollView style={styles.screen} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
    <View style={styles.pageHeading}><Text style={styles.eyebrow}>ACCOUNT</Text><Text style={styles.pageTitle}>Your profile</Text><Text style={styles.sectionSubtitle}>Your Cherry account and preferences.</Text></View>
    <View style={styles.profileHero}>
      <View style={styles.profileAvatar}>{profile?.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={styles.profileAvatarImage} /> : <Text style={styles.profileInitial}>{profile?.display_name?.slice(0, 1) || 'C'}</Text>}</View>
      <View style={styles.profileHeroText}><Text style={styles.profileName}>{profile?.display_name}</Text><Text style={styles.profileLocation}>⌖  {profile?.neighborhood || 'Kenya'}, {profile?.city || 'Kenya'}</Text></View>
      <View style={styles.memberBadge}><Text style={styles.memberBadgeText}>18+ ✓</Text></View>
    </View>
    <View style={styles.profilePanel}><Text style={styles.panelTitle}>Personal details</Text><Text style={styles.detailLabel}>EMAIL ADDRESS</Text><Text style={styles.detailValue}>{email}</Text><Text style={styles.detailLabel}>CITY OR AREA</Text><Text style={styles.detailValue}>{profile?.neighborhood || 'Not set'}</Text><Text style={styles.detailLabel}>ACCOUNT TYPE</Text><Text style={styles.detailValue}>{profile?.role === 'provider' ? 'Companion' : 'Client'}</Text></View>
    <View style={styles.profilePanel}><Text style={styles.panelTitle}>Your Cherry</Text><ProfileRow icon="♡" title="Saved companions" subtitle={`${savedCount} saved profiles`} /><ProfileRow icon="◉" title="Currency" subtitle={profile?.preferred_currency === 'USD' ? 'US Dollar (USD)' : 'Kenyan Shilling (KES)'} /><ProfileRow icon="◇" title="Privacy & security" subtitle="Manage your account safely" last /></View>
    <Pressable onPress={onSignOut} style={styles.signOutButton}><Text style={styles.signOutText}>Sign out</Text></Pressable>
    <Text style={styles.homeFootnoteText}>Cherry · Good company. Better moments.</Text>
  </ScrollView>;
}

function CompanionCard({ person, compact = false }: { person: CompanionCardData; compact?: boolean }) {
  const photo = person.photos?.find((item) => item.isPrimary)?.url ?? person.photos?.[0]?.url;
  return <Pressable style={[styles.companionCard, compact && styles.companionCardCompact]}>
    <View style={[styles.companionImageWrap, compact && styles.companionImageCompact]}>
      {photo ? <Image source={{ uri: photo }} style={styles.companionImage} resizeMode="cover" /> : <View style={[styles.companionImage, styles.photoFallback]}><Image source={require('../../assets/cherry.png')} style={styles.fallbackCherry} /></View>}
      <View style={styles.imageScrim} />
      <View style={styles.availabilityPill}><View style={styles.liveDot} /><Text style={styles.availabilityText}>{person.is_online ? 'Available now' : person.availability_label || 'Meet by arrangement'}</Text></View>
      <View style={styles.imageRating}><Text style={styles.ratingText}>★ {Number(person.rating || 0).toFixed(1)}</Text></View>
    </View>
    <View style={styles.companionInfo}>
      <View style={styles.companionNameRow}><Text numberOfLines={1} style={styles.companionName}>{person.display_name}{person.age ? `, ${person.age}` : ''}</Text>{person.verification_status === 'verified' ? <Text style={styles.verifiedBadge}>✓</Text> : null}</View>
      <Text numberOfLines={1} style={styles.companionHeadline}>{person.headline || person.categories?.[0] || 'Thoughtful company & private evenings'}</Text>
      <Text numberOfLines={2} style={styles.companionBio}>{person.short_bio || `Available in ${person.neighborhood} for curated dining, events, and relaxed conversation.`}</Text>
      <View style={styles.companionFoot}><Text numberOfLines={1} style={styles.companionArea}>⌖  {person.neighborhood}</Text><Text style={styles.companionPrice}>KSh {Number(person.starting_price_kes || 0).toLocaleString()}<Text style={styles.priceUnit}> / hr</Text></Text></View>
    </View>
  </Pressable>;
}

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.filterChip, active && styles.filterChipActive]}><Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text></Pressable>;
}

function EmptyCard({ title, detail }: { title: string; detail: string }) {
  return <View style={styles.emptyCard}><View style={styles.emptyIcon}><Text style={styles.emptyIconText}>♡</Text></View><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{detail}</Text></View>;
}

function ProfileRow({ icon, title, subtitle, last = false }: { icon: string; title: string; subtitle: string; last?: boolean }) {
  return <View style={[styles.profileRow, last && styles.profileRowLast]}><View style={styles.profileRowIcon}><Text style={styles.profileRowGlyph}>{icon}</Text></View><View style={styles.profileRowCopy}><Text style={styles.profileRowTitle}>{title}</Text><Text style={styles.profileRowSubtitle}>{subtitle}</Text></View><Text style={styles.rowChevron}>›</Text></View>;
}

function dateLabel(value: string) {
  if (!value) return 'Date to be confirmed';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function statusLabel(value: string) {
  return ({ pending: 'Pending review', accepted: 'Accepted', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled', rejected: 'Declined' } as Record<string, string>)[value] ?? value.replaceAll('_', ' ');
}

function statusColor(value: string) {
  return value === 'pending' ? styles.statusPending : ['accepted', 'confirmed', 'in_progress'].includes(value) ? styles.statusAccepted : styles.statusOther;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper }, page: { padding: 20, paddingBottom: 34 }, homePage: { paddingBottom: 34 },
  hero: { minHeight: 455, justifyContent: 'flex-end', backgroundColor: C.dark, overflow: 'hidden', borderBottomLeftRadius: 26, borderBottomRightRadius: 26 }, heroContent: { padding: 20, paddingTop: 28, gap: 21 }, heroPills: { gap: 8, alignItems: 'center' }, heroPill: { minHeight: 38, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,.24)', backgroundColor: 'rgba(255,255,255,.17)', flexDirection: 'row', alignItems: 'center', gap: 7 }, heroPillIcon: { color: '#FFB7CC', fontSize: 15, fontWeight: '700' }, heroPillText: { color: C.white, fontSize: 12, fontWeight: '600' }, livePill: { minHeight: 38, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,.15)', backgroundColor: 'rgba(20,12,18,.34)', flexDirection: 'row', alignItems: 'center', gap: 7 }, liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#64E7B3' },
  heroCopy: { gap: 6 }, heroEyebrow: { color: '#FFD1DE', fontSize: 11, fontWeight: '800', letterSpacing: 2 }, heroTitle: { color: C.white, fontSize: 39, lineHeight: 42, fontWeight: '800', letterSpacing: -1.9 }, heroDescription: { color: 'rgba(255,255,255,.82)', fontSize: 14, lineHeight: 21, maxWidth: 330, marginTop: 2 },
  searchBox: { minHeight: 55, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.97)', flexDirection: 'row', alignItems: 'center', padding: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,.55)', shadowColor: '#170A10', shadowOpacity: .2, shadowRadius: 15, elevation: 4 }, searchIcon: { color: '#9F3154', fontSize: 23, paddingLeft: 9, paddingRight: 7 }, searchInput: { flex: 1, color: C.ink, fontSize: 12, paddingVertical: 8, minWidth: 0 }, searchButton: { height: 43, paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }, searchButtonText: { color: C.white, fontSize: 12, fontWeight: '800' },
  nextBooking: { marginHorizontal: 16, marginTop: 18, minHeight: 86, borderRadius: 21, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 11, shadowColor: '#351923', shadowOpacity: .06, shadowRadius: 14, elevation: 2 }, calendarBadge: { width: 44, height: 44, borderRadius: 15, backgroundColor: C.rose, alignItems: 'center', justifyContent: 'center' }, calendarGlyph: { color: '#9F3154', fontSize: 21, fontWeight: '700' }, nextBookingCopy: { flex: 1, minWidth: 0 }, nextBookingTitle: { color: C.ink, fontSize: 12, fontWeight: '700' }, nextBookingMeta: { color: C.muted, fontSize: 11, marginTop: 5 }, nextBookingArrow: { fontSize: 24, color: C.muted }, statusPending: { color: '#B45100' }, statusAccepted: { color: C.green }, statusOther: { color: C.muted },
  sectionHeader: { paddingHorizontal: 20, paddingTop: 26, paddingBottom: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 10 }, flexOne: { flex: 1, minWidth: 0 }, eyebrow: { color: '#9F3154', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginBottom: 5 }, sectionTitle: { color: C.ink, fontSize: 23, lineHeight: 28, fontWeight: '800', letterSpacing: -.7 }, sectionSubtitle: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 4 }, textLink: { backgroundColor: C.rose, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 2 }, textLinkLabel: { color: '#9F3154', fontSize: 11, fontWeight: '700' }, companionRail: { paddingHorizontal: 16, paddingBottom: 6, gap: 12 },
  pageHeading: { marginTop: 8, marginBottom: 18 }, pageTitle: { color: C.ink, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -1 }, exploreSearch: { height: 52, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, marginBottom: 13 }, searchIconDark: { color: '#9F3154', fontSize: 22, marginRight: 8 }, exploreInput: { flex: 1, color: C.ink, fontSize: 14 }, chipRail: { gap: 8, paddingBottom: 4 }, filterChip: { paddingHorizontal: 14, minHeight: 36, borderRadius: 19, justifyContent: 'center', backgroundColor: C.white, borderWidth: 1, borderColor: C.line }, filterChipActive: { backgroundColor: C.ink, borderColor: C.ink }, filterChipText: { color: C.muted, fontSize: 11, fontWeight: '700' }, filterChipTextActive: { color: C.white }, resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 12 }, resultCount: { color: C.muted, fontSize: 12 },
  companionCard: { width: '100%', marginBottom: 15, borderRadius: 21, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, overflow: 'hidden', shadowColor: '#351923', shadowOpacity: .055, shadowRadius: 12, elevation: 2 }, companionCardCompact: { width: 250, marginBottom: 0 }, companionImageWrap: { height: 224, backgroundColor: C.dark, position: 'relative' }, companionImageCompact: { height: 170 }, companionImage: { width: '100%', height: '100%' }, photoFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#EBDDE3' }, fallbackCherry: { width: 50, height: 50 }, imageScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,8,15,.08)' }, availabilityPill: { position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(28,21,26,.72)', borderColor: 'rgba(255,255,255,.22)', borderWidth: 1 }, availabilityText: { color: C.white, fontSize: 10, fontWeight: '700' }, imageRating: { position: 'absolute', right: 12, bottom: 12, backgroundColor: 'rgba(28,21,26,.67)', borderRadius: 14, paddingHorizontal: 9, paddingVertical: 6 }, ratingText: { color: C.white, fontSize: 11, fontWeight: '800' }, companionInfo: { padding: 14 }, companionNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 }, companionName: { flexShrink: 1, color: C.ink, fontSize: 17, fontWeight: '800' }, verifiedBadge: { color: '#1689DE', fontSize: 15, fontWeight: '900' }, companionHeadline: { color: '#9F3154', fontSize: 12, fontWeight: '700', marginTop: 3 }, companionBio: { color: '#65535C', fontSize: 12, lineHeight: 17, marginTop: 8 }, companionFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F2EAEF', paddingTop: 11, marginTop: 11, gap: 8 }, companionArea: { color: C.muted, fontSize: 11, flex: 1 }, companionPrice: { color: C.ink, fontSize: 12, fontWeight: '800' }, priceUnit: { color: C.muted, fontSize: 10, fontWeight: '500' },
  bookingTabs: { gap: 7, paddingVertical: 3, marginBottom: 14 }, bookingTab: { backgroundColor: '#F1EDEF', borderRadius: 11, minHeight: 39, paddingHorizontal: 13, justifyContent: 'center' }, bookingTabActive: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, shadowColor: '#23171D', shadowOpacity: .06, shadowRadius: 5, elevation: 1 }, bookingTabText: { color: C.muted, fontSize: 11, fontWeight: '600' }, bookingTabTextActive: { color: C.ink, fontWeight: '800' }, bookingCard: { backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 15, marginBottom: 12 }, bookingCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 }, bookingName: { color: C.ink, fontSize: 14, fontWeight: '800' }, bookingService: { color: C.muted, fontSize: 12, marginTop: 3 }, statusPill: { fontSize: 10, fontWeight: '800', backgroundColor: C.soft, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 12, overflow: 'hidden' }, bookingDivider: { height: 1, backgroundColor: '#F1E9ED', marginTop: 14, marginBottom: 11 }, bookingDetails: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, bookingMeta: { color: C.muted, fontSize: 11 }, bookingAmount: { color: C.ink, fontSize: 13, fontWeight: '800' },
  profileHero: { minHeight: 116, borderRadius: 21, backgroundColor: C.ink, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden' }, profileAvatar: { height: 64, width: 64, borderRadius: 32, backgroundColor: '#F7D5E0', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 3, borderColor: C.white }, profileAvatarImage: { height: '100%', width: '100%' }, profileInitial: { color: '#9F3154', fontSize: 25, fontWeight: '800' }, profileHeroText: { flex: 1 }, profileName: { color: C.white, fontSize: 17, fontWeight: '800' }, profileLocation: { color: 'rgba(255,255,255,.74)', fontSize: 11, marginTop: 6 }, memberBadge: { backgroundColor: '#DDF7EA', borderRadius: 13, paddingHorizontal: 8, paddingVertical: 6 }, memberBadgeText: { color: '#128257', fontSize: 9, fontWeight: '900' }, profilePanel: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 16, marginTop: 14 }, panelTitle: { color: C.ink, fontSize: 17, fontWeight: '800', marginBottom: 12 }, detailLabel: { color: C.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 9 }, detailValue: { color: C.ink, fontSize: 13, marginTop: 3 }, profileRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1E9ED' }, profileRowLast: { borderBottomWidth: 0 }, profileRowIcon: { height: 34, width: 34, borderRadius: 11, backgroundColor: C.rose, alignItems: 'center', justifyContent: 'center' }, profileRowGlyph: { color: '#9F3154', fontSize: 18, fontWeight: '700' }, profileRowCopy: { flex: 1 }, profileRowTitle: { color: C.ink, fontSize: 12, fontWeight: '700' }, profileRowSubtitle: { color: C.muted, fontSize: 10, marginTop: 3 }, rowChevron: { color: C.muted, fontSize: 22 }, signOutButton: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#E8DCE1', backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', marginTop: 15 }, signOutText: { color: C.ink, fontSize: 13, fontWeight: '800' },
  messagePrivacy: { padding: 14, borderWidth: 1, borderColor: '#F0DDE4', backgroundColor: '#FFF4F7', borderRadius: 17, flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 3 }, messageLock: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F7E0E8', alignItems: 'center', justifyContent: 'center' }, messageLockGlyph: { color: '#9F3154', fontSize: 19, fontWeight: '800' }, messagePrivacyTitle: { color: C.ink, fontSize: 12, fontWeight: '800' }, messagePrivacyCopy: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  emptyCard: { alignItems: 'center', backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 21, paddingHorizontal: 22, paddingVertical: 28, marginTop: 5 }, emptyIcon: { width: 44, height: 44, borderRadius: 16, backgroundColor: C.rose, alignItems: 'center', justifyContent: 'center', marginBottom: 9 }, emptyIconText: { color: C.pink, fontSize: 22 }, emptyTitle: { color: C.ink, fontSize: 16, fontWeight: '800', textAlign: 'center' }, emptyText: { color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5 }, errorBanner: { borderRadius: 14, backgroundColor: '#FFF0F2', padding: 13, marginHorizontal: 16, marginTop: 6 }, errorText: { color: '#B4233F', fontSize: 12 }, homeFootnote: { paddingHorizontal: 20, paddingTop: 15, alignItems: 'center' }, homeFootnoteText: { color: '#9B8991', fontSize: 10, textAlign: 'center' },
});
