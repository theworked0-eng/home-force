import { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { C, F } from './theme';

// Знак: крыша дома над гантелью. Те же фигуры использованы в иконке приложения.
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Логотип HOME FORCE">
      <Rect width={100} height={100} rx={24} fill={C.neon} />
      <Path d="M24 45 L50 22 L76 45" fill="none" stroke={C.on} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={20} y={56} width={10} height={22} rx={4} fill={C.on} />
      <Rect x={32} y={51} width={11} height={32} rx={4} fill={C.on} />
      <Rect x={41} y={63} width={18} height={8} fill={C.on} />
      <Rect x={57} y={51} width={11} height={32} rx={4} fill={C.on} />
      <Rect x={70} y={56} width={10} height={22} rx={4} fill={C.on} />
    </Svg>
  );
}

export function Loader() {
  const show = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(show, { toValue: 1, duration: 450, useNativeDriver: true }).start(); }, [show]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Logo />
        <Animated.View style={{ opacity: show, transform: [{ translateX: show.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }}>
          <Text style={{ fontFamily: F, fontSize: 28, lineHeight: 32, color: C.text }}>HOME{'\n'}FORCE</Text>
        </Animated.View>
      </View>
    </View>
  );
}
