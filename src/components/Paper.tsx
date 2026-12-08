import { Asset } from 'expo-asset';
import { ImageBackground, Platform, StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme';

const grain = require('../../assets/paper-grain.png');

/** Full-screen paper background with grain at ~5% opacity. */
export function ScreenBackground({ children, style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]} {...rest}>
      {Platform.OS === 'web' ? (
        // react-native-web doesn't tile resizeMode="repeat"; use a CSS background instead.
        <View
          style={[
            StyleSheet.absoluteFill,
            { pointerEvents: 'none', opacity: 0.05 },
            { backgroundImage: `url(${Asset.fromModule(grain).uri})`, backgroundRepeat: 'repeat' } as object,
          ]}
        />
      ) : (
        <ImageBackground
          source={grain}
          resizeMode="repeat"
          style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
          imageStyle={{ opacity: 0.05 }}
        />
      )}
      {children}
    </View>
  );
}

/**
 * Faint coffee-ring stain. Purely decorative: always place it absolutely,
 * in a corner or behind empty space, never behind text.
 */
export function CoffeeRing({ size = 120, opacity = 0.12 }: { size?: number; opacity?: number }) {
  const { colors } = useTheme();
  const r = size / 2 - 6;
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.accent} strokeOpacity={opacity} strokeWidth={5} fill="none" />
      <Circle
        cx={size / 2 + 2}
        cy={size / 2 - 1}
        r={r - 4}
        stroke={colors.accent}
        strokeOpacity={opacity * 0.6}
        strokeWidth={2}
        strokeDasharray={`${r * 2} ${r * 0.6}`}
        fill="none"
      />
    </Svg>
  );
}
