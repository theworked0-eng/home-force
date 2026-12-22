import { View } from 'react-native';
import { Stats } from '../data';
import { ACHIEVEMENTS, EXERCISES, isoDay } from '../game';
import { Card, H, Screen, T } from '../ui';
import { C } from '../theme';

export default function Progress({ stats }: { stats: Stats }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = isoDay(new Date(Date.now() - (13 - i) * 864e5));
    return { day, xp: stats.days.filter(d => d.day === day).reduce((a, d) => a + d.xp, 0) };
  });
  const max = Math.max(1, ...days.map(d => d.xp));
  const records = EXERCISES.filter(e => stats.records[e.id]);
  return (
    <Screen>
      <H>Прогресс</H>
      <Card>
        <T>Опыт за тренировки, 14 дней</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 4 }}>
          {days.map(d => <View key={d.day} style={{ flex: 1, height: Math.max(3, (d.xp / max) * 120), backgroundColor: d.xp ? C.neon : C.line, borderRadius: 3 }} />)}
        </View>
        <T dim>{days[0].day.slice(5)} — сегодня. Максимум за день: {Math.max(...days.map(d => d.xp))} XP</T>
        <T>Всего тренировок: {stats.workouts}</T>
      </Card>
      <H>Личные рекорды за тренировку</H>
      {records.length === 0 && <T dim>Появятся после первой тренировки.</T>}
      {records.map(e => <Card key={e.id}><T>{e.name}: {stats.records[e.id]} {e.unit}</T></Card>)}
      <H>Достижения</H>
      {Object.entries(ACHIEVEMENTS).map(([code, [title, text]]) => {
        const got = stats.achievements.includes(code);
        return <Card key={code} active={got}><T dim={!got}>{got ? '★ ' : '☆ '}{title}</T><T dim>{text}</T></Card>;
      })}
    </Screen>
  );
}
