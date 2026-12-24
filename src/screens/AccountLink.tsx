import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ruError, supabase } from '../supabase';
import { Btn, Card, Field, T } from '../ui';
import { C } from '../theme';

/** Возвращает текст ошибки или пустую строку. */
export async function linkAccount(email: string, password: string): Promise<string> {
  const mail = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(mail)) return 'Проверьте адрес почты';
  if (password.length < 6) return 'Пароль — минимум 6 символов';
  const first = await supabase.auth.updateUser({ email: mail });
  if (first.error) return ruError(first.error.message);
  if (first.data.user.email !== mail) return 'Сервер ждёт подтверждения почты. Привязка пока не настроена (выключите Confirm email в Supabase).';
  const second = await supabase.auth.updateUser({ password });
  if (second.error && !/different from the old/i.test(second.error.message)) return ruError(second.error.message);
  await supabase.auth.refreshSession();
  return '';
}

// Привязка почты к текущему профилю: прогресс остаётся, можно войти с другого телефона.
export function LinkAccount({ user }: { user: User }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  if (!user.is_anonymous) return <Card><T>Аккаунт сохранён</T><T dim small>{user.email}</T></Card>;

  const link = async () => setMsg(await linkAccount(email, password));

  return (
    <Card>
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
