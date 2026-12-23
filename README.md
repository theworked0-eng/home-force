# HOME FORCE

Домашние тренировки с RPG-прокачкой. React Native + Expo + Supabase.

## 1. Сервер (Supabase)
1. Создайте проект на https://supabase.com.
2. SQL Editor → вставьте весь `supabase/schema.sql` → Run.
3. Включите анонимный вход в Supabase (Authentication → Sign In / Providers → Anonymous Sign-Ins).
4. Project Settings → API: скопируйте Project URL и ключ `anon` / publishable.
   Ключ `service_role` / secret в приложение и на GitHub не добавляйте.

Профиль сохраняется на сервере, но привязан к анонимной сессии на устройстве.
Без почты или телефона восстановить его после очистки данных или переустановки приложения нельзя.

## 4. GitHub и APK
1. Создайте на GitHub пустой репозиторий `home-force` (без README).
2. В папке проекта:

       git remote add origin https://github.com/ВАШ_ЛОГИН/home-force.git
       git push -u origin main

3. Settings → Secrets and variables → Actions: добавьте `EXPO_PUBLIC_SUPABASE_URL` и `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
4. Actions → Android APK → Run workflow. Готовый `home-force.apk` появится в разделе Releases.

APK подписан отладочным ключом: годится для установки себе и тестировщикам.
Для Google Play нужен собственный ключ подписи и формат AAB.

## Запуск на компьютере

    cp .env.example .env   # впишите свои значения
    npm install
    npx expo run:android   # нужна Android Studio

## Как устроена игра
- Опыт начисляет только сервер (`complete_workout`), с лимитом 400 XP за тренировки в день.
- Выполнение упражнений отмечает сам пользователь, проверить это приложение не может.
- Уровень L требует 15·L·(L−1) опыта; ранги E–S по уровням 1–100.
- Тренировки по понедельникам, средам и пятницам, остальные дни — восстановление.

## Перед публичным запуском
Нужны политика конфиденциальности (собираются имя, фамилия, возраст, рост, вес) и веб-страница для удаления аккаунта.
