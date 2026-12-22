# HOME FORCE

Домашние тренировки с RPG-прокачкой. React Native + Expo + Supabase.

## 1. Сервер (Supabase)
1. Создайте проект на https://supabase.com.
2. SQL Editor → вставьте весь `supabase/schema.sql` → Run.
3. Authentication → URL Configuration → Redirect URLs: добавьте `homeforce://**`.
4. Project Settings → API: скопируйте Project URL и ключ `anon` / publishable.
   Ключ `service_role` / secret в приложение и на GitHub не добавляйте.

## 2. Вход через Google
1. В Google Cloud Console настройте экран согласия и создайте OAuth Client ID типа **Web application**.
2. В Authorized redirect URI вставьте callback-адрес из Supabase (Authentication → Providers → Google).
3. Client ID и Client Secret впишите там же и включите провайдер.

## 3. Письма
Встроенная почта Supabase подходит только для проверки: у неё жёсткие лимиты и она может
не доставлять письма посторонним адресам. Перед запуском подключите свой SMTP.

## 4. GitHub и APK
1. Создайте на GitHub пустой репозиторий `home-force` (без README).
2. В папке проекта:

       git remote add origin https://github.com/ВАШ_ЛОГИН/home-force.git
       git push -u origin main

3. Settings → Secrets and variables → Actions: добавьте `EXPO_PUBLIC_SUPABASE_URL` и `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
4. Actions → Android APK → Run workflow. Готовый APK появится в Artifacts.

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
Нужны политика конфиденциальности (собираются почта, возраст, рост, вес) и веб-страница для удаления аккаунта.
