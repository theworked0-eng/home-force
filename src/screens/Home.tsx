import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Profile } from '../supabase';
import { Stats } from '../data';
import { byId, levelOf, planFor, QUESTS, rankOf, xpFor } from '../game';
import { Btn, Card, H, Rank, Row, Screen, Sub, T } from '../ui';
import { C } from '../theme';

export default function Home({ profile, stats, train }: { profile: Profile; stats: Stats; train: () => void }) {
  const level = levelOf(profile.xp), rank = rankOf(level), plan = planFor(profile);
  const next = level < 100 ? xpFor(level + 1) : null;
  const done = QUESTS.filter(q => stats.quests.includes(q.id)).length;
  return (
    <Screen>
      <View>
        <T dim>Привет,</T>
        <H>{profile.name.split(' ')[0]}</H>
      </View>
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
        <Rank letter={rank.letter} size={188} progress={next ? (profile.xp - xpFor(level)) / (next - xpFor(level)) : 1} />
        <T display>{rank.title}, уровень {level}</T>
        <T dim small>{next ? `До уровня ${level + 1}: ${next - profile.xp} XP` : 'Максимальный уровень'}</T>
        {stats.streak > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="flame" size={18} color={C.gold} />
            <T color={C.gold}>Серия: {stats.streak}</T>
          </View>
        )}
      </View>
      <Sub>Тренировка на сегодня</Sub>
      <Card>
        {plan ? <>
          <T display>{plan.title}</T>
          <View>
            {plan.items.map((it, i) => (
              <Row key={it.id} line={i > 0}>
                <View style={{ flex: 1 }}><T>{byId(it.id).name}</T></View>
                <T color={C.glow}>{it.sets} × {it.reps}{byId(it.id).unit === 'сек' ? ' с' : ''}</T>
              </Row>
            ))}
          </View>
          <Btn title="Начать тренировку" onPress={train} />
        </> : <><T display>Восстановление</T><T dim>Сегодня мышцы отдыхают. Тренировки — в понедельник, среду и пятницу.</T></>}
      </Card>
      <Sub>Задания дня, {done} из {QUESTS.length}</Sub>
      <Card>
        {QUESTS.map((q, i) => {
          const ok = stats.quests.includes(q.id);
          return (
            <Row key={q.id} line={i > 0}>
              <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={ok ? C.ok : C.dim} />
              <View style={{ flex: 1 }}><T dim={ok}>{q.title}</T></View>
              <T color={ok ? C.ok : C.glow}>+{q.xp}</T>
            </Row>
          );
        })}
      </Card>
    </Screen>
  );
}
