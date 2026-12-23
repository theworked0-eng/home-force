import { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Polygon, Stop, Text as SvgText } from 'react-native-svg';
import { C, F } from './theme';

export const Screen = ({ children }: { children: ReactNode }) => (
  <ScrollView style={{ flex: 1 }} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">{children}</ScrollView>
);
export const H = ({ children }: { children: ReactNode }) => <Text style={s.h}>{children}</Text>;
export const Sub = ({ children }: { children: ReactNode }) => <Text style={s.sub}>{children}</Text>;
export const T = ({ children, dim, color, small, display }:
  { children: ReactNode; dim?: boolean; color?: string; small?: boolean; display?: boolean }) =>
  <Text style={[s.t, display && { fontFamily: F }, small && { fontSize: 13, lineHeight: 18 }, dim && { color: C.dim }, color ? { color } : null]}>{children}</Text>;
export const Card = ({ children, active }: { children: ReactNode; active?: boolean }) =>
  <View style={[s.card, active && { borderColor: C.neon }]}>{children}</View>;
export const Row = ({ children, line }: { children: ReactNode; line?: boolean }) =>
  <View style={[s.row, line && { borderTopWidth: 1, borderColor: C.line }]}>{children}</View>;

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
      style={({ pressed }) => [s.btn, ghost && s.ghost, disabled && s.off, pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 }]}>
      {busy ? <ActivityIndicator color={C.text} /> : <Text style={[s.btnText, disabled && { color: C.dim }]}>{title}</Text>}
    </Pressable>
  );
}
export function Field({ label, ...p }: TextInputProps & { label: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T dim small>{label}</T>
      <TextInput {...p} accessibilityLabel={label} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={[s.input, focus && { borderColor: C.neon }]} placeholderTextColor={C.dim} />
    </View>
  );
}
export function Stepper({ value, onChange, step, label }: { value: string; onChange: (v: string) => void; step: number; label: string }) {
  const bump = (d: number) => { Haptics.selectionAsync().catch(() => {}); onChange(String(Math.max(1, Math.min(600, (Number(value) || 0) + d)))); };
  return (
    <View style={s.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel="Меньше" onPress={() => bump(-step)} style={s.step}><Ionicons name="remove" size={26} color={C.glow} /></Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} keyboardType="number-pad" maxLength={3} style={s.big} />
        <T dim small>{label}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Больше" onPress={() => bump(step)} style={s.step}><Ionicons name="add" size={26} color={C.glow} /></Pressable>
    </View>
  );
}
export function Choice<V extends string>({ label, value, options, onChange }:
  { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T dim small>{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, title]) => (
          <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)}
            style={[s.chip, v === value && { borderColor: C.neon, backgroundColor: C.neon }]}>
            <Text style={s.t}>{title}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export const Bar = ({ value }: { value: number }) => {
  const filled = Math.round(Math.max(0, Math.min(1, value)) * 20);
  return (
    <View style={{ flexDirection: 'row', gap: 3, alignSelf: 'stretch' }}>
      {Array.from({ length: 20 }, (_, i) => <View key={i} style={[s.seg, i < filled && { backgroundColor: C.neon }]} />)}
    </View>
  );
};

// Щит ранга — главный знак приложения
export function Rank({ letter, size = 150 }: { letter: string; size?: number }) {
  const edge = letter === 'S' ? C.gold : C.neon;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`Ранг ${letter}`}>
      <Defs><LinearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#3b1a70" /><Stop offset="1" stopColor="#0b0614" />
      </LinearGradient></Defs>
      <Polygon points="50,2 93,26 93,74 50,98 7,74 7,26" fill="none" stroke={edge} strokeOpacity={0.25} strokeWidth={4} />
      <Polygon points="50,9 87,30 87,70 50,91 13,70 13,30" fill="url(#g)" stroke={edge} strokeWidth={1.5} />
      <SvgText x="50" y="66" textAnchor="middle" fontSize="46" fontFamily={F} fill={C.text}>{letter}</SvgText>
    </Svg>
  );
}

const s = StyleSheet.create({
  screen: { padding: 20, gap: 14, paddingBottom: 40 },
  h: { color: C.text, fontSize: 28, fontFamily: F },
  sub: { color: C.text, fontSize: 18, fontFamily: F, marginTop: 10 },
  t: { color: C.text, fontSize: 16, lineHeight: 22 },
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  btn: { backgroundColor: C.neon, borderRadius: 14, minHeight: 54, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  ghost: { backgroundColor: C.raise },
  off: { backgroundColor: C.card },
  btnText: { color: C.text, fontSize: 16, fontFamily: F },
  input: { color: C.text, backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 17 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 56, height: 56, borderRadius: 14, backgroundColor: C.raise, alignItems: 'center', justifyContent: 'center' },
  big: { color: C.text, fontFamily: F, fontSize: 36, textAlign: 'center', padding: 0, minWidth: 100 },
  chip: { borderColor: C.line, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  seg: { flex: 1, height: 10, borderRadius: 2, backgroundColor: C.line, transform: [{ skewX: '-20deg' }] },
});
