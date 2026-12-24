// Анимированная схема техники: фигура плавно переходит между двумя положениями.
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { C } from './theme';

type P = [number, number];
// side: head, shoulder, hip, knee, foot, elbow, hand. Координаты в поле 120×80, пол на y=72.
type Pose = P[];
const stand: Pose = [[60, 12], [60, 24], [60, 45], [60, 58], [60, 72], [62, 35], [62, 46]];
const PUSH: [Pose, Pose] = [
  [[92, 34], [82, 42], [55, 52], [39, 60], [22, 70], [83, 56], [83, 70]],
  [[93, 55], [83, 60], [55, 63], [39, 66], [22, 70], [72, 54], [83, 70]],
];
const KNEE: [Pose, Pose] = [
  [[92, 33], [82, 41], [60, 55], [45, 70], [28, 62], [83, 56], [83, 70]],
  [[93, 55], [83, 59], [61, 65], [45, 70], [28, 62], [72, 53], [83, 70]],
];
const POSES: Record<string, [Pose, Pose]> = {
  pushup: PUSH, knee_pushup: KNEE,
  crunch: [
    [[24, 66], [36, 68], [62, 68], [78, 48], [90, 70], [34, 56], [26, 62]],
    [[38, 45], [46, 55], [62, 68], [78, 48], [90, 70], [48, 44], [39, 42]],
  ],
  plank: [
    [[94, 46], [83, 52], [56, 57], [40, 62], [22, 70], [83, 70], [96, 70]],
    [[94, 47], [83, 53], [56, 59], [40, 63], [22, 70], [83, 70], [96, 70]],
  ],
  squat: [
    stand.map((p, i): P => (i >= 5 ? [p[0] + 8, p[1] - 8] : p)),
    [[65, 29], [62, 40], [45, 57], [66, 58], [60, 72], [74, 44], [86, 43]],
  ],
  lunge: [
    stand,
    [[60, 24], [60, 36], [60, 55], [78, 55], [78, 72], [62, 46], [62, 55]],
  ],
  bag_curl: [
    stand,
    [[60, 12], [60, 24], [60, 45], [60, 58], [60, 72], [62, 37], [70, 27]],
  ],
  bag_press: [
    [[60, 18], [60, 30], [60, 49], [60, 60], [60, 72], [70, 36], [69, 25]],
    [[60, 18], [60, 30], [60, 49], [60, 60], [60, 72], [64, 17], [66, 4]],
  ],
  bag_row: [
    [[82, 27], [72, 33], [50, 45], [58, 58], [54, 72], [74, 46], [76, 58]],
    [[82, 27], [72, 33], [50, 45], [58, 58], [54, 72], [57, 32], [66, 44]],
  ],
};
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pts = (...p: P[]) => p.map(x => x.join(',')).join(' ');

export default function Figure({ id }: { id: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined, alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (!alive || reduce) return;
      const start = Date.now();
      timer = setInterval(() => setT((1 - Math.cos((Date.now() - start) / 450)) / 2), 50);
    });
    return () => { alive = false; if (timer) clearInterval(timer); };
  }, []);

  const front = id === 'wide_pushup' || id === 'narrow_pushup';
  let body;
  if (front) {
    // вид спереди: видно, насколько широко стоят ладони
    const half = id === 'wide_pushup' ? 34 : 7;
    const y = 28 + t * 22, elbow = id === 'wide_pushup' ? 30 : 14;
    body = <>
      <Circle cx={60} cy={y - 9} r={8} fill={C.glow} />
      <Line x1={47} y1={y + 4} x2={73} y2={y + 4} stroke={C.text} strokeWidth={5} strokeLinecap="round" />
      {[-1, 1].map(d => <Polyline key={d} fill="none" stroke={C.text} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"
        points={pts([60 + d * 13, y + 4], [60 + d * (Math.max(13, half) + t * elbow * 0.5), (y + 72) / 2], [60 + d * half, 71])} />)}
    </>;
  } else {
    const [a, b] = POSES[id] ?? [stand, stand];
    const p = a.map((x, i) => mix(x, b[i], t));
    const [head, sh, hip, knee, foot, el, hand] = p;
    const limb = { fill: 'none', stroke: C.text, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    body = <>
      <Circle cx={head[0]} cy={head[1]} r={7} fill={C.glow} />
      <Polyline points={pts(sh, hip, knee, foot)} {...limb} />
      {id === 'lunge' && <Polyline points={pts(hip, mix([60, 58], [50, 70], t), mix([60, 72], [34, 68], t))} {...limb} opacity={0.5} />}
      <Polyline points={pts(sh, el, hand)} {...limb} />
      {id.startsWith('bag') && <Rect x={hand[0] - 6} y={hand[1] - 2} width={12} height={10} rx={3} fill={C.neon} />}
    </>;
  }
  return (
    <View accessibilityLabel="Схема выполнения упражнения" style={{ backgroundColor: C.raise, borderRadius: 14 }}>
      <Svg width="100%" height={140} viewBox="0 -4 120 82">
        <Line x1={6} y1={74} x2={114} y2={74} stroke={C.dim} strokeWidth={1} />
        {body}
      </Svg>
    </View>
  );
}
