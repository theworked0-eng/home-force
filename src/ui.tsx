import { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { C } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start(); }, [fade]);
  return (
    <Animated.View style={{ flex: 1, opacity: fade }}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </Animated.View>
  );
}
export const H = ({ children }: { children: ReactNode }) => <Text style={s.h}>{children}</Text>;
export const T = ({ children, dim, color }: { children: ReactNode; dim?: boolean; color?: string }) =>
  <Text style={[s.t, dim && { color: C.dim }, color ? { color } : null]}>{children}</Text>;
export const Card = ({ children, active }: { children: ReactNode; active?: boolean }) =>
  <View style={[s.card, active && { borderColor: C.neon }]}>{children}</View>;

export function Btn({ title, onPress, ghost, disabled }: { title: string; onPress: () => unknown; ghost?: boolean; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const press = async () => {
    Haptics.selectionAsync().catch(() => {});
    setBusy(true);
    try { await onPress(); } finally { if (alive.current) setBusy(false); }
  };
  return (
    <Pressable accessibilityRole="button" onPress={press} disabled={busy || disabled}
      style={({ pressed }) => [s.btn, ghost && s.ghost, (pressed || disabled) && { opacity: 0.6 }]}>
      {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={s.btnText}>{title}</Text>}
    </Pressable>
  );
}
export const Field = (p: TextInputProps & { label: string }) => (
  <View style={{ gap: 4 }}>
    <T dim>{p.label}</T>
    <TextInput {...p} style={s.input} placeholderTextColor={C.dim} />
  </View>
);
export function Choice<V extends string>({ label, value, options, onChange }:
  { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T dim>{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, title]) => (
          <Pressable key={v} onPress={() => onChange(v)} style={[s.chip, v === value && { borderColor: C.neon, backgroundColor: C.line }]}>
            <Text style={s.t}>{title}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export const Bar = ({ value }: { value: number }) => (
  <View style={s.track}><View style={[s.fill, { width: `${Math.max(0, Math.min(1, value)) * 100}%` }]} /></View>
);

const s = StyleSheet.create({
  screen: { padding: 16, gap: 12, paddingBottom: 32 },
  h: { color: C.glow, fontSize: 24, fontWeight: '800', textShadowColor: C.neon, textShadowRadius: 12 },
  t: { color: C.text, fontSize: 16 },
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  btn: { backgroundColor: C.neon, borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.neon },
  ghost: { backgroundColor: 'transparent' },
  btnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  input: { color: C.text, backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
  chip: { borderColor: C.line, borderWidth: 1, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14 },
  track: { height: 10, backgroundColor: C.line, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, backgroundColor: C.neon },
});
