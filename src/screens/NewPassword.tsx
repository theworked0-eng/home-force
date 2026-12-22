import { useState } from 'react';
import { ruError, supabase } from '../supabase';
import { Btn, Field, H, Screen, T } from '../ui';

export default function NewPassword({ done }: { done: () => void }) {
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <Screen>
      <H>Новый пароль</H>
      <Field label="Минимум 6 символов" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      {!!msg && <T>{msg}</T>}
      <Btn title="Сохранить" onPress={async () => {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) setMsg(ruError(error.message)); else done();
      }} />
      <Btn ghost title="Отмена" onPress={done} />
    </Screen>
  );
}
