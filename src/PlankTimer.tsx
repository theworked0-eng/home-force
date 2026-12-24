import { useEffect, useState } from 'react';
import { Text, Vibration, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { Btn, T } from './ui';
import { C, F } from './theme';

function Running({ start, target, onStop }: { start: number; target: number; onStop: (sec: number) => void }) {
  useKeepAwake(); // экран не гаснет, пока идёт планка
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);
  const elapsed = Math.floor((now - start) / 1000); // отрицательное значение — подготовка
  useEffect(() => {
    if (elapsed === 0) Vibration.vibrate(300);
    if (elapsed === target) Vibration.vibrate([0, 400, 200, 400]);
  }, [elapsed, target]);
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Text style={{ fontFamily: F, fontSize: 64, color: elapsed >= target ? C.ok : C.text }}>{elapsed < 0 ? -elapsed : elapsed}</Text>
      <T dim small>{elapsed < 0 ? 'Примите положение' : `секунд из ${target}`}</T>
      <View style={{ alignSelf: 'stretch' }}>
        <Btn title={elapsed < 1 ? 'Отменить' : 'Стоп и записать'} onPress={() => onStop(Math.min(600, Math.max(0, elapsed)))} />
      </View>
    </View>
  );
}

export default function PlankTimer({ target, onDone }: { target: number; onDone: (sec: number) => void }) {
  const [start, setStart] = useState(0);
  if (!start) return <Btn title="Запустить таймер" onPress={() => setStart(Date.now() + 3000)} />;
  return <Running start={start} target={target} onStop={sec => { setStart(0); if (sec > 0) onDone(sec); }} />;
}
