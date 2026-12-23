import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stats } from '../data';
import { ACHIEVEMENTS, EXERCISES, isoDay } from '../game';
import { Card, H, Row, Screen, Sub, T } from '../ui';
import { C, F } from '../theme';

export default function Progress({ stats }: { stats: Stats }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const day = isoDay(new Date(Date.now() - (13 - i) * 864e5));
    return { day, xp: stats.days.filter(d => d.day === day).reduce((a, d) => a + d.xp, 0) };
  });
  const max = Math.max(1, ...days.map(d => d.xp));
  const records = EXERCISES.filter(e => stats.records[e.id]);
  const total = days.reduce((a, d) => a + d.xp, 0);
  return (
    <Screen>
      <H>Прогресс</H>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[[stats.workouts, 'тренировок всего'], [total, 'XP за 14 дней']].map(([n, label]) => (
          <View key={label} style={{ flex: 1 }}><Card><Text style={{ fontFamily: F, fontSize: 32, color: C.glow }}>{n}</Text><T dim small>{label}</T></Card></View>
        ))}
      </View>
      <Card>
        <T>Опыт по дням</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 4 }}>
          {days.map(d => <View key={d.day} style={{ flex: 1, height: Math.max(4, (d.xp / max) * 130), backgroundColor: d.xp ? C.neon : C.line, borderRadius: 3 }} />)}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T dim small>{days[0].day.slice(8)}.{days[0].day.slice(5, 7)}</T><T dim small>сегодня</T>
        </View>
      </Card>
      <Sub>Рекорды за тренировку</Sub>
      <Card>
        {records.length === 0 && <T dim>Завершите первую тренировку, и здесь появятся рекорды.</T>}
        {records.map((e, i) => (
          <Row key={e.id} line={i > 0}><View style={{ flex: 1 }}><T>{e.name}</T></View><T display color={C.glow}>{stats.records[e.id]}{e.unit === 'сек' ? ' с' : ''}</T></Row>
        ))}
      </Card>
      <Sub>Достижения, {stats.achievements.length} из {Object.keys(ACHIEVEMENTS).length}</Sub>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {Object.entries(ACHIEVEMENTS).map(([code, [title, text]]) => {
          const got = stats.achievements.includes(code);
          return (
            <View key={code} style={{ width: '48%', backgroundColor: C.card, borderWidth: 1, borderColor: got ? C.gold : C.line, borderRadius: 18, padding: 14, gap: 6 }}>
              <Ionicons name={got ? 'trophy' : 'lock-closed'} size={24} color={got ? C.gold : C.dim} />
              <T dim={!got}>{title}</T><T dim small>{text}</T>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
