import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { levelOf, rankOf } from './game';
import { Btn, Rank, T } from './ui';
import { C } from './theme';

export default function LevelUp({ userId, xp }: { userId: string; xp: number }) {
  const [level, setLevel] = useState(0);
  const [newRank, setNewRank] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const now = levelOf(xp), key = `level:${userId}`;
    AsyncStorage.getItem(key).then(async v => {
      await AsyncStorage.setItem(key, String(now));
      if (!v || now <= Number(v)) return;
      setNewRank(rankOf(now).letter !== rankOf(Number(v)).letter);
      setLevel(now);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (!(await AccessibilityInfo.isReduceMotionEnabled())) {
        scale.setValue(0.3);
        Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }).start();
      }
    });
  }, [userId, xp, scale]);
  if (!level) return null;
  const rank = rankOf(level);
  return (
    <Modal transparent animationType="fade" onRequestClose={() => setLevel(0)}>
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 16 }}>
        <Animated.View style={{ transform: [{ scale }] }}><Rank letter={rank.letter} size={200} /></Animated.View>
        <T display>{newRank ? `Новый ранг: ${rank.title}` : 'Новый уровень!'}</T>
        <T>Уровень {level}</T>
        <View style={{ alignSelf: 'stretch' }}><Btn title="Продолжить" onPress={() => setLevel(0)} /></View>
      </View>
    </Modal>
  );
}
