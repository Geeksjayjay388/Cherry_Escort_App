import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Heart, Info, MapPin, RotateCcw, ShieldCheck, X } from 'lucide-react-native';
import { ProviderProfile } from '../types';
import { COLORS, RADII } from '../theme/tokens';
import { useCherry } from '../context/useCherry';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.28;

export function NearbySwipeDeck({ providers }: { providers: ProviderProfile[] }) {
  const { currency, swipes, recordSwipe, viewProviderProfile, getProviderDistanceKm } = useCherry();
  const [sessionIndex, setSessionIndex] = useState(0);
  const position = useRef(new Animated.ValueXY()).current;

  const swipedSet = useMemo(() => new Set(swipes.map((s) => s.providerId)), [swipes]);
  const deck = useMemo(
    () => providers.filter((p) => !swipedSet.has(p.id) || sessionIndex === 0),
    [providers, swipedSet, sessionIndex]
  );

  const activeList = deck.length > 0 ? deck : providers;
  const current = activeList[sessionIndex % Math.max(1, activeList.length)];

  const triggerSwipe = (direction: 'left' | 'right') => {
    if (!current) return;
    void Haptics.impactAsync(
      direction === 'right' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
    );
    Animated.timing(position, {
      toValue: { x: direction === 'right' ? SCREEN_WIDTH + 80 : -SCREEN_WIDTH - 80, y: 0 },
      duration: 210,
      useNativeDriver: false,
    }).start(() => {
      position.setValue({ x: 0, y: 0 });
      void recordSwipe(current.id, direction);
      setSessionIndex((i) => i + 1);
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, gesture) => Math.abs(gesture.dx) > 10,
      onPanResponderMove: (_evt, gesture) => {
        position.setValue({ x: gesture.dx, y: gesture.dy * 0.25 });
      },
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dx > SWIPE_THRESHOLD) {
          triggerSwipe('right');
        } else if (gesture.dx < -SWIPE_THRESHOLD) {
          triggerSwipe('left');
        } else {
          Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
            friction: 6,
          }).start();
        }
      },
    })
  ).current;

  if (!current) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>No companions in this filter yet</Text>
        <Text style={styles.emptySub}>Try clearing your location or category filter to discover more.</Text>
        <Pressable onPress={() => setSessionIndex(0)} style={styles.resetBtn}>
          <RotateCcw size={15} color={COLORS.cherryDark} />
          <Text style={styles.resetText}>Restart Deck</Text>
        </Pressable>
      </View>
    );
  }

  const photo = getPrimaryPhoto(current);
  const rotate = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
    outputRange: ['-10deg', '0deg', '10deg'],
  });
  const saveOpacity = position.x.interpolate({
    inputRange: [15, 95],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const passOpacity = position.x.interpolate({
    inputRange: [-95, -15],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.wrap}>
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.deckCard,
          {
            transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }],
          },
        ]}
      >
        {photo ? (
          <Image source={{ uri: photo }} style={styles.deckPhoto} resizeMode="cover" />
        ) : (
          <View style={styles.deckPlaceholder}>
            <Text style={styles.deckPlaceholderText}>
              {current.displayName.slice(0, 2).toUpperCase()}
            </Text>
          </View>
        )}

        <Animated.View style={[styles.stampSave, { opacity: saveOpacity }]}>
          <Text style={styles.stampSaveText}>SAVE</Text>
        </Animated.View>
        <Animated.View style={[styles.stampPass, { opacity: passOpacity }]}>
          <Text style={styles.stampPassText}>PASS</Text>
        </Animated.View>

        <LinearGradient
          colors={['transparent', 'rgba(25,19,22,0.92)']}
          style={styles.deckOverlay}
        >
          <View style={styles.deckHeader}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.deckName}>
                  {current.displayName}, {current.age}
                </Text>
                {current.verificationStatus === 'verified' && (
                  <ShieldCheck size={16} color="#60A5FA" />
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <MapPin size={13} color="#FFC0D3" />
                <Text style={styles.deckMeta}>
                  {current.neighborhood} · {getProviderDistanceKm(current)} km away
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => viewProviderProfile(current.id)}
              style={styles.infoBtn}
            >
              <Info size={18} color={COLORS.white} />
            </Pressable>
          </View>

          <Text style={styles.deckBio} numberOfLines={2}>
            {current.headline || current.shortBio || 'Available for curated Kenya companionship'}
          </Text>

          <Text style={styles.deckPrice}>
            {current.startingPriceKes > 0
              ? `From ${formatCurrency(current.startingPriceKes, currency)} / hr`
              : 'View profile for rates'}
          </Text>
        </LinearGradient>
      </Animated.View>

      <View style={styles.controls}>
        <Pressable onPress={() => triggerSwipe('left')} style={styles.passCircle}>
          <X size={24} color={COLORS.rose} />
        </Pressable>
        <Pressable onPress={() => viewProviderProfile(current.id)} style={styles.profileCircle}>
          <Info size={20} color={COLORS.ink} />
        </Pressable>
        <Pressable onPress={() => triggerSwipe('right')} style={styles.likeCircle}>
          <Heart size={24} color={COLORS.white} fill={COLORS.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 16 },
  deckCard: {
    width: '100%',
    height: 410,
    borderRadius: RADII.xl,
    overflow: 'hidden',
    backgroundColor: COLORS.ink,
    elevation: 6,
  },
  deckPhoto: { width: '100%', height: '100%' },
  deckPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cherryDeep,
  },
  deckPlaceholderText: { fontSize: 48, fontWeight: '800', color: '#FFC0D3' },
  stampSave: {
    position: 'absolute',
    top: 24,
    left: 20,
    borderWidth: 3,
    borderColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    transform: [{ rotate: '-12deg' }],
  },
  stampSaveText: { fontSize: 20, fontWeight: '900', color: '#10B981' },
  stampPass: {
    position: 'absolute',
    top: 24,
    right: 20,
    borderWidth: 3,
    borderColor: COLORS.rose,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    transform: [{ rotate: '12deg' }],
  },
  stampPassText: { fontSize: 20, fontWeight: '900', color: COLORS.rose },
  deckOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 18,
    paddingTop: 52,
  },
  deckHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deckName: { fontSize: 22, fontWeight: '700', color: COLORS.white },
  deckMeta: { fontSize: 12, color: '#FFD6E3', fontWeight: '500' },
  infoBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckBio: { fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 8, lineHeight: 18 },
  deckPrice: { fontSize: 13, fontWeight: '800', color: '#FFC0D3', marginTop: 6 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  passCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  profileCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likeCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.cherry,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  emptySub: { fontSize: 13, color: COLORS.muted, textAlign: 'center', marginTop: 6 },
  resetBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.full,
  },
  resetText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
});
