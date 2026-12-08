import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  FadeInDown,
  FadeInLeft,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ArrowUpRight, Cpu, Crosshair, Layers, Play } from 'lucide-react-native';
import type { SitePageTab } from '../types/chess';
import { COLORS, FONTS, RADII } from '../theme/tokens';

interface SiteHeaderProps {
  activeTab: SitePageTab;
  onSelectTab: (tab: SitePageTab) => void;
}

const ALL_NAV_ITEMS: Array<{
  id: SitePageTab;
  label: string;
  Icon: typeof Play;
}> = [
  { id: 'home', label: 'Analyze', Icon: Play },
  { id: 'how-it-works', label: 'How It Works', Icon: Layers },
  { id: 'engine', label: 'Engine', Icon: Cpu },
  { id: 'features', label: 'Features', Icon: Crosshair },
];

export function SiteHeader({ activeTab, onSelectTab }: SiteHeaderProps) {
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);

  const visibleItems = ALL_NAV_ITEMS.filter((item) => item.id !== activeTab);

  // Reanimated shared values for 3-light-lines morph & pulse ring
  const topRotate = useSharedValue(0);
  const topY = useSharedValue(0);
  const topWidth = useSharedValue(20);

  const midOpacity = useSharedValue(1);
  const midX = useSharedValue(0);
  const midWidth = useSharedValue(14);

  const botRotate = useSharedValue(0);
  const botY = useSharedValue(0);
  const botWidth = useSharedValue(16);

  const ringScale = useSharedValue(0.85);
  const ringOpacity = useSharedValue(0);

  useEffect(() => {
    const springCfg = { damping: 14, stiffness: 210, mass: 0.75 };
    if (menuOpen) {
      topY.value = withSpring(6, springCfg);
      topRotate.value = withSpring(45, springCfg);
      topWidth.value = withSpring(20, springCfg);

      midX.value = withTiming(12, { duration: 200, easing: Easing.out(Easing.cubic) });
      midWidth.value = withTiming(0, { duration: 180 });
      midOpacity.value = withTiming(0, { duration: 180 });

      botY.value = withSpring(-6, springCfg);
      botRotate.value = withSpring(-45, springCfg);
      botWidth.value = withSpring(20, springCfg);
    } else {
      topY.value = withSpring(0, springCfg);
      topRotate.value = withSpring(0, springCfg);
      topWidth.value = withSpring(20, springCfg);

      midX.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
      midWidth.value = withSpring(14, springCfg);
      midOpacity.value = withTiming(1, { duration: 220 });

      botY.value = withSpring(0, springCfg);
      botRotate.value = withSpring(0, springCfg);
      botWidth.value = withSpring(16, springCfg);
    }
  }, [botRotate, botWidth, botY, menuOpen, midOpacity, midWidth, midX, topRotate, topWidth, topY]);

  const triggerPulse = () => {
    ringScale.value = 0.85;
    ringOpacity.value = 0.75;
    ringScale.value = withTiming(1.42, { duration: 420, easing: Easing.out(Easing.cubic) });
    ringOpacity.value = withSequence(
      withTiming(0.7, { duration: 80 }),
      withTiming(0, { duration: 340 })
    );
  };

  const handleToggle = () => {
    triggerPulse();
    setMenuOpen((prev) => !prev);
  };

  const topLineStyle = useAnimatedStyle(() => ({
    width: topWidth.value,
    transform: [{ translateY: topY.value }, { rotate: `${topRotate.value}deg` }],
  }));

  const midLineStyle = useAnimatedStyle(() => ({
    width: midWidth.value,
    opacity: midOpacity.value,
    transform: [{ translateX: midX.value }],
  }));

  const botLineStyle = useAnimatedStyle(() => ({
    width: botWidth.value,
    transform: [{ translateY: botY.value }, { rotate: `${botRotate.value}deg` }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[styles.headerWrapper, { top: Math.max(insets.top, 8) + 4 }]}
      >
        {/* Left Brand Pill */}
        <Pressable
          onPress={() => {
            setMenuOpen(false);
            onSelectTab('home');
          }}
          style={styles.brandPill}
          accessibilityRole="button"
          accessibilityLabel="OpenReview Home"
        >
          <View style={styles.knightBadge}>
            <Text style={styles.knightChar}>♞</Text>
          </View>
          <Text style={styles.brandName}>OpenReview</Text>
        </Pressable>

        {/* Right Kinetic 3-Light-Lines Toggle */}
        <View style={styles.menuButtonWrap}>
          <Animated.View pointerEvents="none" style={[styles.pulseRing, ringStyle]} />
          <Pressable
            onPress={handleToggle}
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            accessibilityState={{ expanded: menuOpen }}
            style={[styles.menuButton, menuOpen && styles.menuButtonActive]}
          >
            <View style={styles.linesStack}>
              <Animated.View style={[styles.lightLine, topLineStyle]} />
              <Animated.View style={[styles.lightLine, styles.midLineColor, midLineStyle]} />
              <Animated.View style={[styles.lightLine, botLineStyle]} />
            </View>
          </Pressable>
        </View>
      </View>

      {/* Dropdown Navigation Modal Overlay */}
      <Modal
        transparent
        visible={menuOpen}
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
          <View
            style={[styles.drawerContainer, { marginTop: Math.max(insets.top, 8) + 56 }]}
            onStartShouldSetResponder={() => true}
          >
            <Animated.View
              entering={FadeInDown.duration(260).springify().damping(18)}
              style={styles.drawerCard}
            >
              <View style={styles.drawerHeader}>
                <Text style={styles.drawerHeaderLabel}>NAVIGATION</Text>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>Stockfish 19 (Latest)</Text>
                </View>
              </View>

              <View style={styles.drawerList}>
                {visibleItems.map(({ id, label, Icon }, idx) => (
                  <Animated.View
                    key={id}
                    entering={FadeInLeft.delay(idx * 55).duration(240)}
                  >
                    <Pressable
                      onPress={() => {
                        setMenuOpen(false);
                        onSelectTab(id);
                      }}
                      style={({ pressed }) => [
                        styles.drawerItem,
                        pressed && styles.drawerItemPressed,
                      ]}
                    >
                      <View style={styles.drawerItemLeft}>
                        <View style={styles.drawerIconBadge}>
                          <Icon size={14} color={COLORS.textPrimary} strokeWidth={2.2} />
                        </View>
                        <Text style={styles.drawerItemLabel}>{label}</Text>
                      </View>
                      <ArrowUpRight size={16} color={COLORS.textBody} />
                    </Pressable>
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(7, 7, 9, 0.72)',
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  knightBadge: {
    width: 28,
    height: 28,
    borderRadius: RADII.button,
    backgroundColor: COLORS.textSilver,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knightChar: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.bg,
    lineHeight: 18,
  },
  brandName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
    color: COLORS.textSoft,
    letterSpacing: -0.2,
  },
  menuButtonWrap: {
    position: 'relative',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    inset: 0,
    borderRadius: RADII.inset,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: RADII.inset,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    backgroundColor: 'rgba(13, 14, 18, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonActive: {
    borderColor: COLORS.borderStrong,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    transform: [{ scale: 0.96 }],
  },
  linesStack: {
    width: 20,
    height: 14,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  lightLine: {
    height: 2,
    borderRadius: 99,
    backgroundColor: COLORS.textSoft,
    shadowColor: '#ffffff',
    shadowOpacity: 0.55,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  midLineColor: {
    backgroundColor: COLORS.textSilver,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingHorizontal: 16,
  },
  drawerContainer: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  drawerCard: {
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderCard,
    backgroundColor: 'rgba(11, 12, 16, 0.97)',
    padding: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.75,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 18,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  drawerHeaderLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 10,
    letterSpacing: 1.5,
    color: COLORS.textAccessibleMuted,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  statusPillText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10,
    color: '#b5b5be',
  },
  drawerList: {
    marginTop: 6,
    gap: 4,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.inset,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  drawerItemPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  drawerItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerIconBadge: {
    width: 28,
    height: 28,
    borderRadius: RADII.button,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerItemLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
    color: COLORS.textSilver,
  },
});
