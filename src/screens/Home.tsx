import { View } from 'react-native';
import { Profile } from '../supabase';
import { Stats } from '../data';
import { byId, levelOf, planFor, QUESTS, rankOf, xpFor } from '../game';
import { Bar, Btn, Card, H, Screen, T } from '../ui';
import { C } from '../theme';

export default function Home({ profile, stats, train }: { profile: Profile; stats: Stats; train: () => void }) {
  const level = levelOf(profile.xp), rank = rankOf(level), plan = planFor(profile);
  const next = level < 100 ? xpFor(level + 1) : null;
  return (
    <Screen>
      <H>Привет, {profile.name}!</H>
      <Card active>
        <T>Ранг {rank.letter} — {rank.title}</T>
        <T>Уровень {level}</T>
        <Bar value={next ? (profile.xp - xpFor(level)) / (next - xpFor(level)) : 1} />
        <T dim>{next ? `${profile.xp} / ${next} XP` : `${profile.xp} XP — максимальный уровень`}</T>
      </Card>
      <H>На сегодня</H>
      <Card>
        {plan ? <>
          <T>{plan.title}</T>
          {plan.items.map(i => <T key={i.id} dim>• {byId(i.id).name}: {i.sets} × {i.reps} {byId(i.id).unit}</T>)}
          <Btn title="Начать тренировку" onPress={train} />
        </> : <><T>День восстановления</T><T dim>Следующая тренировка — в понедельник, среду или пятницу.</T></>}
      </Card>
      <H>Ежедневные задания</H>
      {QUESTS.map(q => {
        const done = stats.quests.includes(q.id);
        return (
          <Card key={q.id} active={done}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T>{done ? '✓ ' : ''}{q.title}</T><T color={done ? C.ok : C.glow}>+{q.xp} XP</T>
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
