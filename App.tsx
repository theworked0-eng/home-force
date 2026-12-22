import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import type { Session } from '@supabase/supabase-js';
import { configured, Profile, ruError, supabase } from './src/supabase';
import { loadStats, Stats } from './src/data';
import { C } from './src/theme';
import { Btn, H, Screen, T } from './src/ui';
import Auth from './src/screens/Auth';
import NewPassword from './src/screens/NewPassword';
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
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    // ссылки из писем: подтверждение почты и сброс пароля
    const open = async (url: string | null) => {
      if (!url) return;
      const { queryParams, path, hostname } = Linking.parse(url);
      const kind = path || hostname;
      const code = queryParams?.code;
      if (typeof code !== 'string' || !(kind?.endsWith('reset') || kind?.endsWith('confirm'))) return;
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && kind.endsWith('reset')) setRecovery(true);
    };
    Linking.getInitialURL().then(open);
    const link = Linking.addEventListener('url', e => open(e.url));
    return () => { sub.subscription.unsubscribe(); link.remove(); };
  }, []);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const [p, stats] = await Promise.all([supabase.from('profiles').select('*').eq('id', userId).maybeSingle(), loadStats(userId)]);
      if (p.error) throw new Error(p.error.message);
      setData({ profile: p.data as Profile | null, stats });
      setError('');
    } catch (e) { setError(ruError(e instanceof Error ? e.message : String(e))); }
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
  if (!session) return <Auth />;
  if (recovery) return <NewPassword done={() => setRecovery(false)} />;
  if (!data) return error
    ? <Screen><H>Ошибка</H><T>{error}</T><Btn title="Повторить" onPress={reload} /><Btn ghost title="Выйти" onPress={() => supabase.auth.signOut({ scope: 'local' })} /></Screen>
    : <ActivityIndicator style={{ flex: 1 }} color={C.neon} />;
  const { profile, stats } = data;
  if (!profile || editing)
    return <ProfileForm userId={session.user.id} profile={profile} cancel={profile ? () => setEditing(false) : undefined}
      done={async () => { await reload(); setEditing(false); }} />;

  return (
    <View style={{ flex: 1 }}>
      {!!error && <Text style={{ color: C.bad, padding: 8 }}>{error}</Text>}
      {tab === 0 && <Home profile={profile} stats={stats} train={() => setTab(1)} />}
      {tab === 1 && <Workouts profile={profile} onSaved={reload} />}
      {tab === 2 && <Progress stats={stats} />}
      {tab === 3 && <Rating />}
      {tab === 4 && <Account profile={profile} email={session.user.email ?? ''} edit={() => setEditing(true)} reload={reload} />}
      {!keyboard && (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line, paddingVertical: 8 }}>
          {TABS.map(([icon, title], i) => (
            <Pressable key={title} accessibilityRole="tab" onPress={() => { setTab(i); if (i !== 1) reload(); }} style={{ flex: 1, alignItems: 'center' }}>
              <Ionicons name={icon} size={22} color={tab === i ? C.neon : C.dim} />
              <Text style={{ color: tab === i ? C.neon : C.dim, fontSize: 11 }}>{title}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export default function App() {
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
