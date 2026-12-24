import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ruError, supabase } from '../supabase';
import { Btn, Card, Field, T } from '../ui';
import { C } from '../theme';

// Привязка почты к текущему профилю: прогресс остаётся, можно войти с другого телефона.
export function LinkAccount({ user }: { user: User }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  if (!user.is_anonymous) return <Card><T>Аккаунт сохранён</T><T dim small>{user.email}</T></Card>;

  async function link() {
    const mail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setMsg('Проверьте адрес почты');
    if (password.length < 6) return setMsg('Пароль — минимум 6 символов');
    const first = await supabase.auth.updateUser({ email: mail });
    if (first.error) return setMsg(ruError(first.error.message));
    if (first.data.user.email !== mail) return setMsg('Сервер ждёт подтверждения почты. Привязка пока не настроена (выключите Confirm email в Supabase).');
    const second = await supabase.auth.updateUser({ password });
    if (second.error) return setMsg(ruError(second.error.message));
    await supabase.auth.refreshSession();
  }

  return (
    <Card active>
      <T display>Сохраните прогресс</T>
      <T dim small>Без этого он пропадёт при удалении приложения. Запомните пароль: восстановить его пока нельзя.</T>
      <Field label="Электронная почта" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Пароль" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      {!!msg && <T color={C.glow}>{msg}</T>}
      <Btn title="Сохранить аккаунт" onPress={link} />
    </Card>
  );
}

export function SignIn({ cancel }: { cancel: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <>
      <Field label="Электронная почта" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Пароль" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      {!!msg && <T color={C.glow}>{msg}</T>}
      <Btn title="Войти" onPress={async () => {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) setMsg(ruError(error.message));
      }} />
      <Btn ghost title="Назад" onPress={cancel} />
    </>
  );
}
