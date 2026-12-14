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
import {
  Heart,
  MapPin,
  MessageCircle,
  RotateCcw,
  Star,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { ProviderProfile } from '../types';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { C, VerifiedCheck, triggerImpactHaptic } from './CherryUI';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.25;

export function NearbySwipeDeck({ candidates }: { candidates: ProviderProfile[] }) {
  const {
    currency,
    swipes,
    recordSwipe,
    viewProviderProfile,
    startOrOpenConversation,
    getProviderDistanceKm,
  } = useCherry();

  const [sessionSwipedIds, setSessionSwipedIds] = useState<string[]>([]);
  const pan = useRef(new Animated.ValueXY()).current;

  const deck = useMemo(() => {
    const persistedPassed = new Set(swipes.map((s) => s.providerId));
    return candidates.filter(
      (c) => !sessionSwipedIds.includes(c.id) && !persistedPassed.has(c.id)
    );
  }, [candidates, swipes, sessionSwipedIds]);

  const currentCard = deck[0] ?? null;

  const commitSwipe = (direction: 'left' | 'right', card: ProviderProfile) => {
    triggerImpactHaptic();
    Animated.timing(pan, {
      toValue: { x: direction === 'right' ? SCREEN_WIDTH + 100 : -SCREEN_WIDTH - 100, y: 20 },
      duration: 240,
      useNativeDriver: true,
    }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      setSessionSwipedIds((prev) => [...prev, card.id]);
      void recordSwipe(card.id, direction);
    });
  };

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => Boolean(currentCard),
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
    onPanResponderMove: (_, g) => {
      pan.setValue({ x: g.dx, y: g.dy * 0.35 });
    },
    onPanResponderRelease: (_, g) => {
      if (!currentCard) return;
      if (g.dx > SWIPE_THRESHOLD) {
        commitSwipe('right', currentCard);
      } else if (g.dx < -SWIPE_THRESHOLD) {
        commitSwipe('left', currentCard);
      } else {
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          friction: 5,
          useNativeDriver: true,
        }).start();
      }
    },
  });

  const rotate = pan.x.interpolate({
    inputRange: [-SCREEN_WIDTH / 2, 0, SCREEN_WIDTH / 2],
    outputRange: ['-10deg', '0deg', '10deg'],
  });
  const likeOpacity = pan.x.interpolate({
    inputRange: [20, 100],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const passOpacity = pan.x.interpolate({
    inputRange: [-100, -20],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  if (!currentCard) {
    return (
      <View style={styles.emptyDeck}>
        <Heart size={32} color={C.roseButton} />
        <Text style={styles.emptyTitle}>You&apos;ve explored all nearby profiles</Text>
        <Text style={styles.emptyDesc}>
          Reset the stack or switch to Grid / List / Map to revisit companions across Kenya.
        </Text>
        <Pressable
          onPress={() => setSessionSwipedIds([])}
          style={styles.resetBtn}
        >
          <RotateCcw size={15} color="#FFFFFF" />
          <Text style={styles.resetBtnText}>Browse Stack Again</Text>
        </Pressable>
      </View>
    );
  }

  const primaryPhoto = getPrimaryPhoto(currentCard);
  const distKm = getProviderDistanceKm(currentCard);

  return (
    <View style={styles.wrapper}>
      <View style={styles.cardStage}>
        {deck[1] && (
          <View style={styles.nextCardUnderlay}>
            {getPrimaryPhoto(deck[1]) ? (
              <Image
                source={{ uri: getPrimaryPhoto(deck[1])! }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : null}
          </View>
        )}

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.card,
            {
              transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }],
            },
          ]}
        >
          <Pressable
            onPress={() => viewProviderProfile(currentCard.id)}
            style={StyleSheet.absoluteFill}
          >
            {primaryPhoto ? (
              <Image
                source={{ uri: primaryPhoto }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <LinearGradient colors={['#2E1624', '#542236']} style={styles.fallbackFill}>
                <Text style={styles.fallbackText}>{currentCard.displayName.slice(0, 2)}</Text>
              </LinearGradient>
            )}

            <LinearGradient
              colors={['rgba(18,9,15,0.1)', 'rgba(18,9,15,0.1)', 'rgba(20,9,16,0.93)']}
              locations={[0, 0.45, 1]}
              style={StyleSheet.absoluteFill}
            />

            {/* Stamps */}
            <Animated.View style={[styles.stampConnect, { opacity: likeOpacity }]}>
              <Text style={styles.stampConnectText}>CONNECT</Text>
            </Animated.View>
            <Animated.View style={[styles.stampPass, { opacity: passOpacity }]}>
              <Text style={styles.stampPassText}>PASS</Text>
            </Animated.View>

            {/* Bottom Bio Overlay */}
            <View style={styles.overlayBottom}>
              <View style={styles.nameRow}>
                <Text style={styles.cardName}>
                  {currentCard.displayName}
                  {currentCard.age ? `, ${currentCard.age}` : ''}
                </Text>
                {currentCard.verificationStatus === 'verified' && <VerifiedCheck size={19} />}
              </View>

              <View style={styles.locRateRow}>
                <View style={styles.locRow}>
                  <MapPin size={13} color="#FF9FBE" />
                  <Text style={styles.locText}>
                    {currentCard.neighborhood || 'Nairobi'} · {distKm}km
                  </Text>
                </View>
                {currentCard.startingPriceKes > 0 && (
                  <Text style={styles.rateText}>
                    {formatCurrency(currentCard.startingPriceKes, currency)}/hr
                  </Text>
                )}
              </View>

              {currentCard.reviewCount > 0 && (
                <View style={styles.ratingRow}>
                  <Star size={12} color="#FBBF24" fill="#FBBF24" />
                  <Text style={styles.ratingText}>
                    {currentCard.rating.toFixed(1)} ({currentCard.reviewCount} reviews)
                  </Text>
                </View>
              )}

              {currentCard.shortBio ? (
                <Text style={styles.bioText} numberOfLines={2}>
                  {currentCard.shortBio}
                </Text>
              ) : null}

              {currentCard.categories.length > 0 && (
                <View style={styles.tagRow}>
                  {currentCard.categories.slice(0, 3).map((cat) => (
                    <View key={cat} style={styles.tagPill}>
                      <Text style={styles.tagText}>{cat}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </Pressable>
        </Animated.View>
      </View>

      {/* Bottom Round Action Dock */}
      <View style={styles.controlsRow}>
        <Pressable
          onPress={() => commitSwipe('left', currentCard)}
          style={styles.passCircle}
          accessibilityLabel="Pass"
        >
          <X size={26} color="#E11D48" />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerImpactHaptic();
            void startOrOpenConversation(currentCard.id);
          }}
          style={styles.chatCircle}
          accessibilityLabel="Message"
        >
          <MessageCircle size={22} color={C.inkDark} />
        </Pressable>

        <Pressable
          onPress={() => commitSwipe('right', currentCard)}
          style={styles.connectCircle}
          accessibilityLabel="Connect"
        >
          <Heart size={26} color="#FFFFFF" fill="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 16,
    paddingBottom: 20,
  },
  cardStage: {
    width: '100%',
    height: 450,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextCardUnderlay: {
    position: 'absolute',
    width: '94%',
    height: 430,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#F3E5EC',
    transform: [{ scale: 0.96 }, { translateY: 12 }],
  },
  card: {
    width: '100%',
    height: 446,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#25131F',
    borderWidth: 1,
    borderColor: '#EADCE2',
    shadowColor: '#25131F',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  fallbackFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    fontSize: 54,
    fontWeight: '700',
    color: '#FF9FBE',
  },
  stampConnect: {
    position: 'absolute',
    top: 28,
    left: 22,
    borderWidth: 3,
    borderColor: '#34D399',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    transform: [{ rotate: '-14deg' }],
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
  },
  stampConnectText: {
    color: '#6EE7B7',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
  },
  stampPass: {
    position: 'absolute',
    top: 28,
    right: 22,
    borderWidth: 3,
    borderColor: '#FB7185',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    transform: [{ rotate: '14deg' }],
    backgroundColor: 'rgba(225, 29, 72, 0.25)',
  },
  stampPassText: {
    color: '#FDA4AF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
  },
  overlayBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 18,
    gap: 5,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardName: {
    fontSize: 23,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  locRateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locText: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.86)',
    fontWeight: '600',
  },
  rateText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FF9FBE',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  bioText: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.82)',
    lineHeight: 17,
    marginTop: 2,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  passCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#25131F',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  chatCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#25131F',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  connectCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#F42E85',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F42E85',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  emptyDeck: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: C.inkDark,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12.5,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  resetBtn: {
    marginTop: 6,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  resetBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
