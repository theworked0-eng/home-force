import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function setReminders(hour: number | null): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (hour === null) return true;
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('train', { name: 'Тренировки', importance: Notifications.AndroidImportance.DEFAULT });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  // 2 = понедельник, 4 = среда, 6 = пятница
  for (const weekday of [2, 4, 6])
    await Notifications.scheduleNotificationAsync({
      content: { title: 'HOME FORCE', body: 'Сегодня тренировка. Пора прокачаться!' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute: 0, channelId: 'train' },
    });
  return true;
}
