import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Keyboard, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import { configured, Profile, ruError, supabase } from './src/supabase';
import { loadStats, Stats } from './src/data';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { flush } from './src/sync';
import { Loader } from './src/Logo';
import * as SplashScreen from 'expo-splash-screen';

// системная заставка держится, пока не загрузятся шрифты
SplashScreen.preventAutoHideAsync().catch(() => {});
import LevelUp from './src/LevelUp';
import { C, F, FB } from './src/theme';
import { useFonts } from 'expo-font';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { Btn, H, Screen, T } from './src/ui';
import ProfileForm from './src/screens/ProfileForm';
import Home from './src/screens/Home';
import Workouts from './src/screens/Workouts';
import Progress from './src/screens/Progress';
import Rating from './src/screens/Rating';
import Chat from './src/screens/Chat';
import Account from './src/screens/Account';

const TABS = [['home', 'Главная'], ['barbell', 'Тренировки'], ['stats-chart', 'Прогресс'], ['chatbubble', 'Чат'], ['trophy', 'Рейтинг'], ['person', 'Профиль']] as const;

function Main() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [data, setData] = useState<{ profile: Profile | null; stats: Stats } | null>(null);
  const [error, setError] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const userId = session?.user.id;
  // логотип показывается не меньше полутора секунд, чтобы экран не мигал
  const [intro, setIntro] = useState(true);
  useEffect(() => { const t = setTimeout(() => setIntro(false), 1500); return () => clearTimeout(t); }, []);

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

  if (session === undefined || intro) return <Loader />;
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
    : <Loader />;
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
      {tab === 3 && <Chat userId={profile.id} />}
      {tab === 4 && <Rating />}
      {tab === 5 && <Account profile={profile} user={session.user} edit={() => setEditing(true)} reload={reload} />}
      {!keyboard && (
        <View style={{ flexDirection: 'row', paddingBottom: 8, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line }}>
          {TABS.map(([icon, title], i) => (
            <Pressable key={title} accessibilityRole="tab" accessibilityState={{ selected: tab === i }} onPress={() => { setTab(i); if (i !== 1) reload(); }} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: 32, height: 2, marginBottom: 6, backgroundColor: tab === i ? C.neon : 'transparent' }} />
              <Ionicons name={tab === i ? icon : `${icon}-outline`} size={23} color={tab === i ? C.text : C.dim} />
              <Text numberOfLines={1} style={{ color: tab === i ? C.text : C.dim, fontSize: 10, fontFamily: FB }}>{title}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ [F]: Manrope_800ExtraBold, [FB]: Manrope_500Medium });
  useEffect(() => { if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {}); }, [fontsLoaded, fontError]);
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="dark" />
        {configured ? <Main /> : (
          <Screen><H>HOME FORCE</H><T>Сервер не подключён. Заполните файл .env по инструкции в README и соберите приложение заново.</T></Screen>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
