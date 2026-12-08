import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { COLORS, FONTS } from '../theme/tokens';

const CHECKER_CELLS: Array<Array<'dark' | 'light' | 'king'>> = [
  ['dark', 'light', 'dark', 'light', 'light'],
  ['light', 'dark', 'light', 'dark', 'king'],
  ['dark', 'light', 'dark', 'light', 'light'],
];

export function WhiteChessFooter() {
  const insets = useSafeAreaInsets();
  const currentYear = new Date().getFullYear();

  return (
    <View style={styles.footer}>
      {/* Upper White Section */}
      <View style={styles.upperBand}>
        {/* Subtle Crown Silhouette Top-Right */}
        <View pointerEvents="none" style={styles.crownWrap}>
          <Svg width={108} height={74} viewBox="0 0 160 110">
            <Path
              fill="rgba(43, 45, 49, 0.07)"
              d="M18 96L6 30l32 34L62 16l18 46 18-46 24 48 32-34-12 66H18zm-2 6h128v8H16v-8z"
            />
          </Svg>
        </View>

        {/* Left/Top Brand Checkerboard + King + OpenReview */}
        <View style={styles.brandRow}>
          <View>
            {CHECKER_CELLS.map((row, rowIdx) => (
              <View key={rowIdx} style={styles.checkerRow}>
                {row.map((cell, colIdx) => (
                  <View
                    key={colIdx}
                    style={[
                      styles.checkerSquare,
                      cell === 'dark' ? styles.checkerDark : styles.checkerLight,
                    ]}
                  >
                    {cell === 'king' && (
                      <Svg width={26} height={28} viewBox="0 0 32 36">
                        <Path
                          fill={COLORS.footerCharcoal}
                          d="M15 2h2v3h3v2h-3v2.3c2.8.5 5 2.8 5 5.7 0 1.9-.9 3.6-2.3 4.7L21.5 26H10.5l1.8-6.3A5.8 5.8 0 0 1 10 15c0-2.9 2.2-5.2 5-5.7V7h-3V5h3V2zM8 28h16v3H8v-3zm-1 4h18v2H7v-2z"
                        />
                      </Svg>
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>

          <Text style={styles.brandText}>OpenReview</Text>
        </View>

        {/* Horizontal Grandmaster Quotes Split by Center Dark Line (Matches Mobile Spec) */}
        <View style={styles.quotesOuter}>
          <View style={styles.quotesRow}>
            <View style={styles.quoteBlock}>
              <Text style={styles.quoteItalic}>
                “Without the element of enjoyment, it is not worth trying to excel at anything.”
              </Text>
              <Text style={styles.quoteAuthor}>— Magnus Carlsen</Text>
            </View>

            <View style={styles.centerRule} />

            <View style={styles.quoteBlock}>
              <Text style={styles.quoteItalic}>“Never stop dreaming and fighting.”</Text>
              <Text style={styles.quoteAuthor}>— Viswanathan Anand</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Bottom Copyright & LinkedIn Bar (Cleared Above Gesture Bar) */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(36, insets.bottom + 14) },
        ]}
      >
        <Text style={styles.copyrightText}>
          © {currentYear} OpenReview. All rights reserved.
        </Text>
        <Pressable
          onPress={() => void Linking.openURL('https://www.linkedin.com/in/sameerbhosale03')}
          style={styles.devRow}
          accessibilityRole="link"
        >
          <Text style={styles.copyrightText}>
            Developer who created this{' '}
            <Text style={styles.linkedInText}>LinkedIn</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    backgroundColor: COLORS.footerBg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.10)',
    overflow: 'hidden',
  },
  upperBand: {
    position: 'relative',
  },
  crownWrap: {
    position: 'absolute',
    right: 12,
    top: 12,
    zIndex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.10)',
  },
  checkerRow: {
    flexDirection: 'row',
  },
  checkerSquare: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkerDark: {
    backgroundColor: COLORS.footerCharcoal,
  },
  checkerLight: {
    backgroundColor: COLORS.footerBg,
  },
  brandText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 17,
    letterSpacing: -0.3,
    color: COLORS.footerCharcoal,
    paddingLeft: 8,
    paddingRight: 20,
  },
  quotesOuter: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  quotesRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  quoteBlock: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  quoteItalic: {
    fontFamily: FONTS.sansRegular,
    fontStyle: 'italic',
    fontSize: 10.5,
    lineHeight: 15,
    color: COLORS.footerQuoteText,
  },
  quoteAuthor: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 10.5,
    color: COLORS.footerCharcoal,
  },
  centerRule: {
    width: 2,
    backgroundColor: 'rgba(43, 45, 49, 0.65)',
  },
  bottomBar: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.10)',
    backgroundColor: COLORS.footerBottomBg,
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: 'center',
    gap: 6,
  },
  copyrightText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    color: COLORS.footerCopyrightText,
    textAlign: 'center',
  },
  devRow: {
    paddingVertical: 2,
  },
  linkedInText: {
    fontFamily: FONTS.sansSemiBold,
    color: COLORS.footerCharcoal,
    textDecorationLine: 'underline',
  },
});
