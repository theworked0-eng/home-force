import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import { configured, Profile, ruError, supabase } from './src/supabase';
import { loadStats, Stats } from './src/data';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { flush } from './src/sync';
import LevelUp from './src/LevelUp';
import { C, F } from './src/theme';
import { useFonts } from 'expo-font';
import { RussoOne_400Regular } from '@expo-google-fonts/russo-one/400Regular';
import { Btn, H, Screen, T } from './src/ui';
import ProfileForm from './src/screens/ProfileForm';
import Home from './src/screens/Home';
import Workouts from './src/screens/Workouts';
import Progress from './src/screens/Progress';
import Rating from './src/screens/Rating';
import Account from './src/screens/Account';

const TABS = [['home', 'Главная'], ['barbell', 'Тренировки'], ['stats-chart', 'Прогресс'], ['trophy', 'Рейтинг'], ['person', 'Профиль']] as const;

function Main() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [data, setData] = useState<{ profile: Profile | null; stats: Stats } | null>(null);
  const [error, setError] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const userId = session?.user.id;

  const startAnonymousSession = useCallback(async () => {
    setAuthError('');
    try {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      if (!data.session) throw new Error('Не удалось создать анонимный профиль');
      setSession(data.session);
    } catch (e) {
      setSession(null);
      setAuthError(ruError(e instanceof Error ? e.message : String(e)));
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!active) return;
        if (data.session) setSession(data.session);
        else await startAnonymousSession();
      } catch (e) {
        const ref = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').split('//')[1]?.split('.')[0];
        const saved = await AsyncStorage.getItem(`sb-${ref}-auth-token`);
        if (!active) return;
        if (saved) return setSession(JSON.parse(saved));
        setSession(null);
        setAuthError(ruError(e instanceof Error ? e.message : String(e)));
      }
    };
    void initialize();
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
        void startAnonymousSession();
      } else if (s) {
        setSession(s);
      }
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, [startAnonymousSession]);

  const reload = useCallback(async () => {
    if (!userId) return;
    const cache = `cache:${userId}`;
    try {
      await flush(userId);
      const [p, stats] = await Promise.all([supabase.from('profiles').select('*').eq('id', userId).maybeSingle(), loadStats(userId)]);
      if (p.error) throw new Error(p.error.message);
      setData({ profile: p.data as Profile | null, stats });
      setError('');
      if (p.data) await AsyncStorage.setItem(cache, JSON.stringify({ profile: p.data, stats }));
      else await AsyncStorage.removeItem(cache);
    } catch (e) {
      const saved = await AsyncStorage.getItem(cache);
      if (saved) setData(JSON.parse(saved));
      setError(ruError(e instanceof Error ? e.message : String(e)));
    }
  }, [userId]);

  useEffect(() => { setData(null); setTab(0); setEditing(false); reload(); }, [reload]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (editing) { setEditing(false); return true; }
      if (tab) { setTab(0); return true; }
      return false;
    });
    return () => back.remove();
  }, [tab, editing]);

  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { a.remove(); b.remove(); };
  }, []);

  if (session === undefined) return <ActivityIndicator style={{ flex: 1 }} color={C.neon} />;
  if (!session) return (
    <Screen>
      <H>HOME FORCE</H>
      <T>Не удалось создать профиль.</T>
      {!!authError && <T>{authError}</T>}
      <Btn title="Повторить" onPress={startAnonymousSession} />
    </Screen>
  );
  if (!data) return error
    ? <Screen><H>Ошибка</H><T>{error}</T><Btn title="Повторить" onPress={reload} /></Screen>
    : <ActivityIndicator style={{ flex: 1 }} color={C.neon} />;
  const { profile, stats } = data;
  if (!profile || editing)
    return <ProfileForm userId={session.user.id} profile={profile} cancel={profile ? () => setEditing(false) : undefined}
      done={async () => { await reload(); setEditing(false); }} />;

  return (
    <View style={{ flex: 1 }}>
      <LevelUp userId={profile.id} xp={profile.xp} />
      {!!error && <Text style={{ color: C.bad, padding: 8 }}>{error}</Text>}
      {tab === 0 && <Home profile={profile} stats={stats} train={() => setTab(1)} />}
      {tab === 1 && <Workouts profile={profile} onSaved={reload} />}
      {tab === 2 && <Progress stats={stats} />}
      {tab === 3 && <Rating />}
      {tab === 4 && <Account profile={profile} user={session.user} edit={() => setEditing(true)} reload={reload} />}
      {!keyboard && (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line, paddingVertical: 8, backgroundColor: C.bg }}>
          {TABS.map(([icon, title], i) => (
            <Pressable key={title} accessibilityRole="tab" onPress={() => { setTab(i); if (i !== 1) reload(); }} accessibilityState={{ selected: tab === i }} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
              <View style={{ paddingHorizontal: 14, paddingVertical: 4, borderRadius: 12, backgroundColor: tab === i ? C.raise : 'transparent' }}>
                <Ionicons name={tab === i ? icon : `${icon}-outline`} size={22} color={tab === i ? C.glow : C.dim} />
              </View>
              <Text numberOfLines={1} style={{ color: tab === i ? C.text : C.dim, fontSize: 11 }}>{title}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ [F]: RussoOne_400Regular });
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="light" />
        {configured ? <Main /> : (
          <Screen><H>HOME FORCE</H><T>Сервер не подключён. Заполните файл .env по инструкции в README и соберите приложение заново.</T></Screen>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
