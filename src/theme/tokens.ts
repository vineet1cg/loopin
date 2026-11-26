import { Platform } from 'react-native';

/**
 * Apple Minimal Design System Tokens
 * Bright surfaces, crisp typography, restrained borders, flat depth, single electric accent (#0071E3).
 */
export const Colors = {
  primary: '#0071E3',
  secondary: '#0066CC',
  tertiary: '#1D1D1F',
  neutral: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSubtle: '#F5F5F7',
  onSurface: '#1D1D1F',
  background: '#FFFFFF',
  text: '#1D1D1F',
  border: '#E5E7EB',
  muted: '#6E6E73',
  success: '#34C759',
  error: '#FF3B30',
  primarySoft: '#EFF6FF',
  successSoft: '#ECFDF3',
  errorSoft: '#FEF2F2',
} as const;

const textFontFamily = Platform.select({
  ios: 'SF Pro Text',
  android: 'System',
  default: 'System',
});

const displayFontFamily = Platform.select({
  ios: 'SF Pro Display',
  android: 'System',
  default: 'System',
});

export const Typography = {
  headlineDisplay: {
    fontFamily: textFontFamily,
    fontSize: 56,
    fontWeight: '700' as const,
    lineHeight: 67,
    letterSpacing: 0,
  },
  headlineLg: {
    fontFamily: displayFontFamily,
    fontSize: 47,
    fontWeight: '600' as const,
    lineHeight: 60,
    letterSpacing: -0.28,
  },
  headlineMd: {
    fontFamily: displayFontFamily,
    fontSize: 40,
    fontWeight: '600' as const,
    lineHeight: 44,
    letterSpacing: 0,
  },
  headlineSm: {
    fontFamily: textFontFamily,
    fontSize: 33,
    fontWeight: '600' as const,
    lineHeight: 40,
    letterSpacing: 0,
  },
  bodyLg: {
    fontFamily: displayFontFamily,
    fontSize: 28,
    fontWeight: '400' as const,
    lineHeight: 42,
    letterSpacing: 0.196,
  },
  bodyMd: {
    fontFamily: displayFontFamily,
    fontSize: 17,
    fontWeight: '400' as const,
    lineHeight: 25.5,
    letterSpacing: 0,
  },
  bodySm: {
    fontFamily: displayFontFamily,
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 21,
    letterSpacing: 0,
  },
  labelLg: {
    fontFamily: textFontFamily,
    fontSize: 17,
    fontWeight: '400' as const,
    lineHeight: 25.5,
    letterSpacing: 0,
  },
  labelMd: {
    fontFamily: textFontFamily,
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 21,
    letterSpacing: 0,
  },
  labelSm: {
    fontFamily: textFontFamily,
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 15.6,
    letterSpacing: 0.12,
  },
  navSm: {
    fontFamily: textFontFamily,
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 14.4,
    letterSpacing: 0,
  },
  overline: {
    fontFamily: textFontFamily,
    fontSize: 11,
    fontWeight: '500' as const,
    lineHeight: 13.2,
    letterSpacing: 0.22,
  },
} as const;

export const Radii = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const Spacing = {
  xs: 4,
  sm: 12,
  md: 20,
  lg: 58,
  xl: 70,
  gutter: 24,
  section: 80,
} as const;
