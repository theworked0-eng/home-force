import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { Profile, ruError, supabase } from '../supabase';
import { linkAccount, SignIn } from './AccountLink';
import { Bar, Btn, Choice, Field, H, Screen, T } from '../ui';
import { C } from '../theme';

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
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({ ...x, [k]: v }));

  // кнопка «Назад» на телефоне возвращает на предыдущий шаг
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (login) { setLogin(false); return true; }
      if (!profile && step > 0) { setStep(step - 1); setMsg(''); return true; }
      return false;
    });
    return () => back.remove();
  }, [login, step, profile]);

  const nickname = f.nickname.trim();
  const name = [f.firstName.trim(), f.lastName.trim()].filter(Boolean).join(' ');
  const age = Number(f.age), height = Number(f.height_cm), weight = Number(f.weight_kg.replace(',', '.')), max = Number(f.max_pushups);

  function check(n: number): string {
    if (n === 0) {
      if (!/^[A-Za-zА-Яа-яЁё0-9_]{3,20}$/.test(nickname)) return 'Никнейм: 3–20 букв, цифр или _';
      if (!f.firstName.trim() || !f.lastName.trim()) return 'Введите имя и фамилию';
      if (name.length > 40) return 'Имя и фамилия вместе — не длиннее 40 символов';
    }
    if (n === 1) {
      if (!Number.isInteger(age) || age < 13 || age > 100) return 'Возраст: от 13 до 100';
      if (!Number.isInteger(height) || height < 100 || height > 250) return 'Рост: 100–250 см';
      if (!(weight >= 25 && weight <= 300)) return 'Вес: 25–300 кг';
      if (f.max_pushups === '' || !Number.isInteger(max) || max < 0 || max > 500) return 'Отжимания: 0–500';
    }
    return '';
  }

  async function nicknameError(): Promise<string> {
    const free = await supabase.rpc('nickname_available', { p_nick: nickname });
    if (free.error) return ruError(free.error.message);
    return free.data ? '' : 'Этот никнейм уже занят';
  }

  async function next() {
    const error = check(step) || (step === 0 ? await nicknameError() : '');
    setMsg(error);
    if (!error) setStep(step + 1);
  }

  async function save() {
    const invalid = check(0) || check(1) || await nicknameError();
    if (invalid) return setMsg(invalid);
    if (!profile && (email || password)) {
      const error = await linkAccount(email, password);
      if (error) return setMsg(error);
    }
    const row = { nickname, name, age, height_cm: height, weight_kg: weight, max_pushups: max, fitness: f.fitness, goal: f.goal };
    const { error } = profile
      ? await supabase.from('profiles').update(row).eq('id', userId)
      : await supabase.from('profiles').insert({ id: userId, ...row });
    if (error) setMsg(ruError(error.message)); else done();
  }

  const who = <>
    <Field label="Никнейм — его видят в рейтинге" value={f.nickname} onChangeText={set('nickname')} autoCapitalize="none" autoCorrect={false} maxLength={20} />
    <Field label="Имя" value={f.firstName} onChangeText={set('firstName')} maxLength={40} autoCapitalize="words" />
    <Field label="Фамилия" value={f.lastName} onChangeText={set('lastName')} maxLength={40} autoCapitalize="words" />
  </>;
  const pair = (a: React.ReactNode, b: React.ReactNode) => <View style={{ flexDirection: 'row', gap: 12 }}><View style={{ flex: 1 }}>{a}</View><View style={{ flex: 1 }}>{b}</View></View>;
  const body = <>
    {pair(<Field label="Возраст" value={f.age} onChangeText={set('age')} keyboardType="number-pad" maxLength={3} />,
      <Field label="Отжиманий за раз" value={f.max_pushups} onChangeText={set('max_pushups')} keyboardType="number-pad" maxLength={3} />)}
    {pair(<Field label="Рост, см" value={f.height_cm} onChangeText={set('height_cm')} keyboardType="number-pad" maxLength={3} />,
      <Field label="Вес, кг" value={f.weight_kg} onChangeText={set('weight_kg')} keyboardType="decimal-pad" maxLength={5} />)}
  </>;
  const aim = <>
    <Choice label="Подготовка" value={f.fitness} onChange={set('fitness')} options={[['beginner', 'Новичок'], ['middle', 'Средняя'], ['advanced', 'Высокая']]} />
    <Choice label="Цель" value={f.goal} onChange={set('goal')} options={[['strength', 'Сила'], ['muscle', 'Мышцы'], ['endurance', 'Выносливость'], ['health', 'Здоровье']]} />
    <T dim small>При боли, головокружении или сильной одышке остановитесь. Если есть травмы или хронические болезни, сначала спросите врача.</T>
  </>;
  const error = !!msg && <T color={C.bad}>{msg}</T>;

  if (login) return <Screen><H>С возвращением</H><SignIn cancel={() => setLogin(false)} /></Screen>;

  if (profile) return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Screen>
        <H>Мои данные</H>
        {who}{body}{aim}{error}
        <Btn title="Сохранить" onPress={save} />
        {cancel && <Btn ghost title="Отмена" onPress={cancel} />}
      </Screen>
    </KeyboardAvoidingView>
  );

  const titles = [['Как вас зовут?', 'Начнём с имени.'], ['Ваши параметры', 'По ним подберём нагрузку.'], ['Ваша цель', 'Составим программу под неё.']];
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Screen>
        <Bar value={(step + 1) / 3} />
        <View style={{ gap: 4, marginTop: 16, marginBottom: 8 }}>
          <H>{titles[step][0]}</H>
          <T dim>{titles[step][1]}</T>
        </View>
        {step === 0 && who}
        {step === 1 && body}
        {step === 2 && <>
          {aim}
          <T dim small>Почта и пароль — по желанию: с ними прогресс не пропадёт. Восстановить пароль пока нельзя.</T>
          <Field label="Электронная почта" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Field label="Пароль" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
        </>}
        {error}
        <Btn key={step} title={step < 2 ? 'Далее' : 'Начать'} onPress={step < 2 ? next : save} />
        {step > 0 && <Btn ghost title="Назад" onPress={() => { setStep(step - 1); setMsg(''); }} />}
        {step === 0 && (
          <Pressable accessibilityRole="button" onPress={() => setLogin(true)} style={{ alignItems: 'center', padding: 12 }}>
            <T dim>Уже есть аккаунт? <T color={C.glow}>Войти</T></T>
          </Pressable>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
