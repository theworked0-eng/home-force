import { useState } from 'react';
import { View } from 'react-native';
import { Profile, ruError, supabase } from '../supabase';
import { SignIn } from './AccountLink';
import { Btn, Choice, Field, H, Rank, Screen, T } from '../ui';

export default function ProfileForm({ userId, profile, done, cancel }:
  { userId: string; profile: Profile | null; done: () => void; cancel?: () => void }) {
  const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));
  const nameParts = str(profile?.name).trim().split(/\s+/);
  const [f, setF] = useState({
    nickname: str(profile?.nickname), firstName: nameParts[0] ?? '', lastName: nameParts.slice(1).join(' '), age: str(profile?.age), height_cm: str(profile?.height_cm),
    weight_kg: str(profile?.weight_kg), max_pushups: str(profile?.max_pushups),
    fitness: profile?.fitness ?? ('beginner' as Profile['fitness']), goal: profile?.goal ?? ('health' as Profile['goal']),
  });
  const [msg, setMsg] = useState('');
  const [login, setLogin] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({ ...x, [k]: v }));

  async function save() {
    const age = Number(f.age), height = Number(f.height_cm), weight = Number(f.weight_kg.replace(',', '.')), max = Number(f.max_pushups);
    const firstName = f.firstName.trim(), lastName = f.lastName.trim();
    const name = [firstName, lastName].filter(Boolean).join(' ');
    if (!firstName || !lastName) return setMsg('Введите имя и фамилию');
    if (name.length > 40) return setMsg('Имя и фамилия вместе должны быть не длиннее 40 символов');
    if (!Number.isInteger(age) || age < 13 || age > 100) return setMsg('Возраст: от 13 до 100');
    if (!Number.isInteger(height) || height < 100 || height > 250) return setMsg('Рост: 100–250 см');
    if (!(weight >= 25 && weight <= 300)) return setMsg('Вес: 25–300 кг');
    if (f.max_pushups === '' || !Number.isInteger(max) || max < 0 || max > 500) return setMsg('Отжимания: 0–500');
    const nickname = f.nickname.trim();
    if (!/^[A-Za-zА-Яа-яЁё0-9_]{3,20}$/.test(nickname)) return setMsg('Никнейм: 3–20 букв, цифр или _');
    const free = await supabase.rpc('nickname_available', { p_nick: nickname });
    if (free.error) return setMsg(ruError(free.error.message));
    if (!free.data) return setMsg('Этот никнейм уже занят');
    const row = { nickname, name, age, height_cm: height, weight_kg: weight, max_pushups: max, fitness: f.fitness, goal: f.goal };
    const { error } = profile
      ? await supabase.from('profiles').update(row).eq('id', userId)
      : await supabase.from('profiles').insert({ id: userId, ...row });
    if (error) setMsg(ruError(error.message)); else done();
  }

  if (login) return <Screen><H>Вход</H><SignIn cancel={() => setLogin(false)} /></Screen>;

  return (
    <Screen>
      {!profile && <View style={{ alignItems: 'center' }}><Rank letter="E" size={120} /></View>}
      <H>{profile ? 'Мой профиль' : 'Создайте героя'}</H>
      {!profile && <T dim>Позже в разделе «Профиль» привяжите почту, чтобы не потерять прогресс.</T>}
      {!profile && <Btn ghost title="У меня уже есть аккаунт" onPress={() => setLogin(true)} />}
      <Field label="Никнейм (его видят в рейтинге)" value={f.nickname} onChangeText={set('nickname')} autoCapitalize="none" maxLength={20} />
      <Field label="Имя" value={f.firstName} onChangeText={set('firstName')} maxLength={40} autoCapitalize="words" />
      <Field label="Фамилия" value={f.lastName} onChangeText={set('lastName')} maxLength={40} autoCapitalize="words" />
      <Field label="Возраст" value={f.age} onChangeText={set('age')} keyboardType="number-pad" />
      <Field label="Рост, см" value={f.height_cm} onChangeText={set('height_cm')} keyboardType="number-pad" />
      <Field label="Вес, кг" value={f.weight_kg} onChangeText={set('weight_kg')} keyboardType="decimal-pad" />
      <Field label="Максимум отжиманий за подход" value={f.max_pushups} onChangeText={set('max_pushups')} keyboardType="number-pad" />
      <Choice label="Подготовка" value={f.fitness} onChange={set('fitness')} options={[['beginner', 'Новичок'], ['middle', 'Средняя'], ['advanced', 'Высокая']]} />
      <Choice label="Цель" value={f.goal} onChange={set('goal')} options={[['strength', 'Сила'], ['muscle', 'Мышцы'], ['endurance', 'Выносливость'], ['health', 'Здоровье']]} />
      <T dim>Если при упражнении чувствуете боль, головокружение или сильную одышку, остановитесь. При хронических болезнях или травмах сначала посоветуйтесь с врачом.</T>
      {!!msg && <T>{msg}</T>}
      <Btn title="Сохранить" onPress={save} />
      {cancel && <Btn ghost title="Отмена" onPress={cancel} />}
    </Screen>
  );
}
