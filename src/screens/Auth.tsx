import { useState } from 'react';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { ruError, supabase } from '../supabase';
import { Btn, Field, H, Screen, T } from '../ui';

export default function Auth() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  async function submit() {
    setMsg('');
    const mail = email.trim();
    if (!mail.includes('@')) return setMsg('Введите почту');
    if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: Linking.createURL('reset') });
      return setMsg(error ? ruError(error.message) : 'Письмо отправлено. Откройте ссылку на этом телефоне.');
    }
    if (password.length < 6) return setMsg('Пароль — минимум 6 символов');
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (error) setMsg(ruError(error.message));
    } else {
      const { data, error } = await supabase.auth.signUp({ email: mail, password, options: { emailRedirectTo: Linking.createURL('confirm') } });
      if (error) setMsg(ruError(error.message));
      else if (!data.session) setMsg('Проверьте почту и перейдите по ссылке на этом телефоне.');
    }
  }

  async function google() {
    setMsg('');
    const redirectTo = Linking.createURL('auth');
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
    if (error) return setMsg(ruError(error.message));
    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== 'success') return;
    const code = Linking.parse(res.url).queryParams?.code;
    if (typeof code !== 'string') return setMsg('Google не подтвердил вход');
    const ex = await supabase.auth.exchangeCodeForSession(code);
    if (ex.error) setMsg(ruError(ex.error.message));
  }

  return (
    <Screen>
      <H>HOME FORCE</H>
      <T dim>{mode === 'in' ? 'Вход' : mode === 'up' ? 'Регистрация' : 'Восстановление пароля'}</T>
      <Field label="Электронная почта" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      {mode !== 'reset' && <Field label="Пароль" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />}
      {!!msg && <T>{msg}</T>}
      <Btn title={mode === 'in' ? 'Войти' : mode === 'up' ? 'Создать аккаунт' : 'Отправить письмо'} onPress={submit} />
      {mode !== 'reset' && <Btn ghost title="Войти через Google" onPress={google} />}
      <Btn ghost title={mode === 'in' ? 'Нет аккаунта? Регистрация' : 'Назад ко входу'} onPress={() => { setMsg(''); setMode(mode === 'in' ? 'up' : 'in'); }} />
      {mode === 'in' && <Btn ghost title="Забыли пароль?" onPress={() => { setMsg(''); setMode('reset'); }} />}
    </Screen>
  );
}
