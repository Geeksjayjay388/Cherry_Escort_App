import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, CheckCircle2, Info, ShieldCheck, X } from 'lucide-react-native';
import { COLORS, RADII } from '../theme/tokens';
import { useCherry } from '../context/useCherry';

export function CherryBrandMark({
  size = 'md',
  light = false,
  showTagline = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
  showTagline?: boolean;
}) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 44 : 34;
  const textSize = size === 'sm' ? 18 : size === 'lg' ? 26 : 21;

  return (
    <View style={styles.brandRow}>
      <Image
        source={require('../../assets/cherry.png')}
        style={{ width: iconSize, height: iconSize, borderRadius: iconSize / 3 }}
        resizeMode="contain"
      />
      <View>
        <Text
          style={[
            styles.brandTitle,
            { fontSize: textSize, color: light ? COLORS.white : COLORS.ink },
          ]}
        >
          cherry
        </Text>
        {showTagline && (
          <Text
            style={[
              styles.brandTagline,
              { color: light ? 'rgba(255,255,255,0.75)' : COLORS.muted },
            ]}
          >
            Good company. Better moments.
          </Text>
        )}
      </View>
    </View>
  );
}

export function Avatar({
  uri,
  name,
  size = 44,
}: {
  uri?: string | null;
  name: string;
  size?: number;
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0]?.toUpperCase())
      .slice(0, 2)
      .join('') || 'CH';

  if (uri && (uri.startsWith('http') || uri.startsWith('data:') || uri.startsWith('file:'))) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: COLORS.cherrySoft,
        }}
        resizeMode="cover"
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: COLORS.cherrySoft,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: COLORS.cherryBorder,
      }}
    >
      <Text style={{ fontSize: Math.max(12, size * 0.36), fontWeight: '700', color: COLORS.cherryDark }}>
        {initials}
      </Text>
    </View>
  );
}

export function StatusPill({
  label,
  color = COLORS.cherryDark,
  bg = COLORS.cherrySoft,
}: {
  label: string;
  color?: string;
  bg?: string;
}) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function VerifiedBadge({ small = false }: { small?: boolean }) {
  return (
    <View style={[styles.verifiedBadge, small && { paddingHorizontal: 6, paddingVertical: 2 }]}>
      <ShieldCheck size={small ? 11 : 13} color="#1D4ED8" />
      <Text style={[styles.verifiedText, small && { fontSize: 10 }]}>Verified</Text>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryBtnWrap,
        (disabled || loading) && { opacity: 0.55 },
        pressed && { opacity: 0.9 },
        style,
      ]}
    >
      <LinearGradient
        colors={[COLORS.cherry, COLORS.cherryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.primaryBtnGrad}
      >
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.white} />
        ) : (
          <>
            {icon}
            <Text style={styles.primaryBtnText}>{title}</Text>
          </>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function ToastOverlay() {
  const { toasts, dismissToast } = useCherry();
  if (!toasts.length) return null;

  return (
    <View pointerEvents="box-none" style={styles.toastWrap}>
      {toasts.map((toast) => {
        const bg =
          toast.variant === 'error'
            ? '#BE123C'
            : toast.variant === 'warning'
            ? '#B45309'
            : toast.variant === 'success'
            ? '#047857'
            : COLORS.ink;
        return (
          <Pressable
            key={toast.id}
            onPress={() => dismissToast(toast.id)}
            style={[styles.toastCard, { backgroundColor: bg }]}
          >
            {toast.variant === 'success' ? (
              <CheckCircle2 size={16} color={COLORS.white} />
            ) : (
              <Info size={16} color={COLORS.white} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.toastTitle}>{toast.title}</Text>
              {!!toast.description && <Text style={styles.toastDesc}>{toast.description}</Text>}
            </View>
            <X size={14} color="rgba(255,255,255,0.75)" />
          </Pressable>
        );
      })}
    </View>
  );
}

export function LiveBannerOverlay() {
  const {
    liveNotificationBanner,
    dismissLiveNotificationBanner,
    activeRole,
    navigateClient,
    navigateProvider,
    markNotificationRead,
  } = useCherry();

  if (!liveNotificationBanner) return null;

  const handleOpen = () => {
    void markNotificationRead(liveNotificationBanner.id);
    if (liveNotificationBanner.relatedConversationId) {
      if (activeRole === 'provider') {
        navigateProvider('messages', { conversationId: liveNotificationBanner.relatedConversationId });
      } else {
        navigateClient('messages', { conversationId: liveNotificationBanner.relatedConversationId });
      }
    } else if (activeRole === 'provider') {
      navigateProvider('notifications');
    } else {
      navigateClient('notifications');
    }
    dismissLiveNotificationBanner();
  };

  return (
    <View pointerEvents="box-none" style={styles.bannerWrap}>
      <Pressable onPress={handleOpen} style={styles.bannerCard}>
        <View style={styles.bannerIcon}>
          <Bell size={16} color={COLORS.cherry} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle} numberOfLines={1}>
            {liveNotificationBanner.title}
          </Text>
          <Text style={styles.bannerBody} numberOfLines={2}>
            {liveNotificationBanner.body}
          </Text>
        </View>
        <Pressable onPress={dismissLiveNotificationBanner} hitSlop={10}>
          <X size={16} color={COLORS.muted} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandTitle: { fontWeight: '700', letterSpacing: -0.4 },
  brandTagline: { fontSize: 11, fontWeight: '500' },
  pill: {
    borderRadius: RADII.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pillText: { fontSize: 11, fontWeight: '600' },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderRadius: RADII.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  verifiedText: { fontSize: 11, fontWeight: '700', color: '#1D4ED8' },
  primaryBtnWrap: { borderRadius: RADII.md, overflow: 'hidden' },
  primaryBtnGrad: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  toastWrap: {
    position: 'absolute',
    bottom: 92,
    left: 16,
    right: 16,
    gap: 8,
    zIndex: 99,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
  toastTitle: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  toastDesc: { color: 'rgba(255,255,255,0.88)', fontSize: 11, marginTop: 2 },
  bannerWrap: {
    position: 'absolute',
    top: 52,
    left: 14,
    right: 14,
    zIndex: 95,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    shadowColor: COLORS.ink,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  bannerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.cherrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  bannerBody: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
});
