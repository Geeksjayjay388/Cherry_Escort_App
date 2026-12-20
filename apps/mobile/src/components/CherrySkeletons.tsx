import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { C, useReducedMotion } from './CherryUI';

function usePulseOpacity() {
  const reduced = useReducedMotion();
  const anim = useRef(new Animated.Value(reduced ? 0.8 : 0.45)).current;

  useEffect(() => {
    if (reduced) {
      anim.setValue(0.8);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 0.95,
          duration: 780,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0.45,
          duration: 780,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim, reduced]);

  return anim;
}

export function ProviderCardSkeleton({ compact = false }: { compact?: boolean }) {
  const opacity = usePulseOpacity();

  if (compact) {
    return (
      <Animated.View style={[styles.cardCompact, { opacity }]}>
        <View style={styles.compactPortrait} />
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.card, { opacity }]}>
      <View style={styles.portrait} />
      <View style={styles.cardBody}>
        <View style={styles.lineLg} />
        <View style={styles.lineMd} />
        <View style={styles.lineSm} />
        <View style={styles.actionRow}>
          <View style={styles.msgStub} />
          <View style={styles.bookStub} />
        </View>
      </View>
    </Animated.View>
  );
}

export function ProviderFeedSkeleton({
  layout = 'grid',
  count = 4,
}: {
  layout?: 'grid' | 'list';
  count?: number;
}) {
  if (layout === 'list') {
    return (
      <View style={{ gap: 14 }}>
        {Array.from({ length: count }).map((_, i) => (
          <ProviderCardSkeleton key={i} />
        ))}
      </View>
    );
  }
  return (
    <View style={styles.gridTwoCol}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={styles.gridItem}>
          <ProviderCardSkeleton compact />
        </View>
      ))}
    </View>
  );
}

export function BookingCardSkeleton({ count = 3 }: { count?: number }) {
  const opacity = usePulseOpacity();
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.bookingCard, { opacity }]}>
          <View style={styles.bookingTop}>
            <View style={styles.bookingAvatar} />
            <View style={{ flex: 1, gap: 7 }}>
              <View style={[styles.lineLg, { width: '58%' }]} />
              <View style={[styles.lineSm, { width: '40%' }]} />
            </View>
            <View style={styles.pillStub} />
          </View>
          <View style={styles.bookingFooter}>
            <View style={[styles.lineSm, { width: '36%' }]} />
            <View style={styles.btnStub} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

export function ConversationRowSkeleton({ count = 5 }: { count?: number }) {
  const opacity = usePulseOpacity();
  return (
    <View>
      {Array.from({ length: count }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.convRow, { opacity }]}>
          <View style={styles.convAvatar} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={styles.convTopLine}>
              <View style={[styles.lineLg, { width: '44%' }]} />
              <View style={[styles.lineSm, { width: 38 }]} />
            </View>
            <View style={[styles.lineSm, { width: '76%' }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridItem: {
    width: '48%',
  },
  cardCompact: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderSoft,
  },
  compactPortrait: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#EFE4E9',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.borderSoft,
    overflow: 'hidden',
  },
  portrait: {
    width: '100%',
    aspectRatio: 4 / 3.4,
    backgroundColor: '#EFE4E9',
  },
  cardBody: {
    padding: 12,
    gap: 8,
  },
  lineLg: {
    height: 14,
    width: '65%',
    borderRadius: 7,
    backgroundColor: '#EAE0E5',
  },
  lineMd: {
    height: 11,
    width: '92%',
    borderRadius: 6,
    backgroundColor: '#F3ECEF',
  },
  lineSm: {
    height: 10,
    width: '55%',
    borderRadius: 5,
    backgroundColor: '#F3ECEF',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  msgStub: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F3ECEF',
  },
  bookStub: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#EAE0E5',
  },
  bookingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    padding: 15,
    gap: 14,
  },
  bookingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bookingAvatar: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#EFE4E9',
  },
  pillStub: {
    width: 68,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F3ECEF',
  },
  bookingFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F2EAEF',
  },
  btnStub: {
    width: 84,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EAE0E5',
  },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F3EAEE',
  },
  convAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFE4E9',
  },
  convTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
