import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { BookOpen, Heart, LogOut, Shield, ShieldAlert, UserCheck } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { Avatar, PrimaryButton } from '../../components/CherryUI';
import { ProviderCard } from '../../components/ProviderCard';

export function ClientProfileScreen() {
  const {
    userAccount,
    providers,
    currency,
    toggleCurrency,
    isSystemAdmin,
    setAdminMode,
    updateClientProfile,
    setEmergencyModalOpen,
    openLegalModal,
    logout,
  } = useCherry();

  const [displayName, setDisplayName] = useState(userAccount?.displayName ?? '');
  const [phone, setPhone] = useState(userAccount?.phone ?? '');
  const [bio, setBio] = useState(userAccount?.bio ?? '');
  const [trustedName, setTrustedName] = useState(userAccount?.trustedContact?.name ?? '');
  const [trustedPhone, setTrustedPhone] = useState(userAccount?.trustedContact?.phone ?? '');
  const [saving, setSaving] = useState(false);

  if (!userAccount) return null;

  const savedProviders = providers.filter((p) => userAccount.savedProviderIds.includes(p.id));

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateClientProfile({
        displayName: displayName.trim() || userAccount.displayName,
        phone: phone.trim(),
        bio: bio.trim(),
        trustedContact: { name: trustedName.trim(), phone: trustedPhone.trim() },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Avatar uri={userAccount.avatarUrl} name={userAccount.displayName} size={60} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{userAccount.displayName}</Text>
          <Text style={styles.meta}>
            {userAccount.neighborhood}, {userAccount.city}
          </Text>
          <Text style={styles.email}>{userAccount.email}</Text>
        </View>
      </View>

      {isSystemAdmin && (
        <Pressable onPress={() => setAdminMode(true)} style={styles.adminBtn}>
          <Shield size={16} color={COLORS.white} />
          <Text style={styles.adminBtnText}>Open Trust & Safety Admin Console</Text>
        </Pressable>
      )}

      {/* Currency & Safety Quick Tools */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.rowTitle}>Preferred Currency</Text>
            <Text style={styles.rowSub}>Display rates in {currency}</Text>
          </View>
          <Pressable onPress={toggleCurrency} style={styles.pillBtn}>
            <Text style={styles.pillBtnText}>{currency === 'KES' ? 'Switch to USD' : 'Switch to KES'}</Text>
          </Pressable>
        </View>

        <View style={[styles.rowBetween, { marginTop: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Hide Last Seen</Text>
            <Text style={styles.rowSub}>Keep your chat presence private</Text>
          </View>
          <Switch
            value={userAccount.privacy.hideLastSeen}
            onValueChange={(val) =>
              void updateClientProfile({
                privacy: { ...userAccount.privacy, hideLastSeen: val },
              })
            }
            trackColor={{ true: COLORS.cherry }}
          />
        </View>

        <Pressable onPress={() => setEmergencyModalOpen(true)} style={styles.sosBtn}>
          <ShieldAlert size={16} color={COLORS.rose} />
          <Text style={styles.sosBtnText}>Emergency SOS & Safety Check</Text>
        </Pressable>
      </View>

      {/* Edit Details */}
      <View style={styles.card}>
        <View style={styles.sectionTitleRow}>
          <UserCheck size={16} color={COLORS.cherry} />
          <Text style={styles.sectionTitle}>Profile & Trusted Contact</Text>
        </View>

        <Text style={styles.label}>Display Name</Text>
        <TextInput value={displayName} onChangeText={setDisplayName} style={styles.input} />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="+254 7XX XXX XXX"
          placeholderTextColor={COLORS.mutedSoft}
          keyboardType="phone-pad"
          style={styles.input}
        />

        <Text style={styles.label}>Bio</Text>
        <TextInput
          value={bio}
          onChangeText={setBio}
          multiline
          style={[styles.input, { height: 76, textAlignVertical: 'top', paddingTop: 10 }]}
        />

        <Text style={styles.label}>Trusted Emergency Contact Name</Text>
        <TextInput
          value={trustedName}
          onChangeText={setTrustedName}
          placeholder="Friend or family member"
          placeholderTextColor={COLORS.mutedSoft}
          style={styles.input}
        />

        <Text style={styles.label}>Trusted Emergency Contact Phone</Text>
        <TextInput
          value={trustedPhone}
          onChangeText={setTrustedPhone}
          placeholder="+254 7XX XXX XXX"
          placeholderTextColor={COLORS.mutedSoft}
          keyboardType="phone-pad"
          style={styles.input}
        />

        <PrimaryButton
          title={saving ? 'Saving...' : 'Save Changes'}
          onPress={() => void handleSave()}
          loading={saving}
          style={{ marginTop: 12 }}
        />
      </View>

      {/* Saved Favorites */}
      {savedProviders.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={styles.sectionTitleRow}>
            <Heart size={16} color={COLORS.cherry} />
            <Text style={styles.sectionTitle}>Saved Companions ({savedProviders.length})</Text>
          </View>
          {savedProviders.map((prov) => (
            <ProviderCard key={prov.id} provider={prov} />
          ))}
        </View>
      )}

      {/* Legal & Sign Out */}
      <View style={styles.card}>
        <View style={styles.legalLinks}>
          <Pressable onPress={() => openLegalModal('terms')} style={styles.legalBtn}>
            <BookOpen size={14} color={COLORS.cherryDark} />
            <Text style={styles.legalBtnText}>Terms & Conditions</Text>
          </Pressable>
          <Pressable onPress={() => openLegalModal('guidelines')} style={styles.legalBtn}>
            <Shield size={14} color={COLORS.cherryDark} />
            <Text style={styles.legalBtnText}>Community Guidelines</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => void logout()} style={styles.logoutBtn}>
          <LogOut size={16} color={COLORS.rose} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  name: { fontSize: 18, fontWeight: '700', color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.cherryDark, fontWeight: '600', marginTop: 2 },
  email: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  adminBtn: {
    height: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  adminBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  rowSub: { fontSize: 12, color: COLORS.muted },
  pillBtn: {
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  pillBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  sosBtn: {
    marginTop: 8,
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.roseSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sosBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.rose },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.ink, marginTop: 4 },
  input: {
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.ink,
    backgroundColor: '#FFFCFD',
  },
  legalLinks: { flexDirection: 'row', gap: 10 },
  legalBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgSoft,
  },
  legalBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  logoutBtn: {
    marginTop: 6,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.roseSoft,
    backgroundColor: COLORS.roseSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { fontSize: 13, fontWeight: '700', color: COLORS.rose },
});
