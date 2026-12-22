import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);

// Сессия хранится на устройстве: при повторном запуске вход автоматический.
export const supabase = createClient(url || 'https://not-configured.invalid', key || 'not-configured', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
});

export function ruError(message: string): string {
  const map: [RegExp, string][] = [
    [/invalid login credentials/i, 'Неверная почта или пароль'],
    [/already registered/i, 'Эта почта уже зарегистрирована'],
    [/email not confirmed/i, 'Подтвердите почту по ссылке из письма'],
    [/password should be/i, 'Пароль слишком простой (минимум 6 символов)'],
    [/rate limit/i, 'Слишком много попыток. Подождите немного'],
    [/profiles_nickname_key/i, 'Этот никнейм уже занят'],
    [/profiles_nickname_check/i, 'Никнейм: 3–20 букв, цифр или _'],
    [/network|fetch/i, 'Нет связи с сервером. Проверьте интернет'],
  ];
  return map.find(([re]) => re.test(message))?.[1] ?? message;
}

export type Profile = {
  id: string; nickname: string; name: string; age: number; height_cm: number; weight_kg: number;
  fitness: 'beginner' | 'middle' | 'advanced'; goal: 'strength' | 'muscle' | 'endurance' | 'health';
  max_pushups: number; avatar_url: string | null; xp: number;
};
