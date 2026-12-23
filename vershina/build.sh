#!/bin/sh
# Нужны пакеты Ubuntu: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
set -e
: "${KEYSTORE_PASS:?Задайте пароль ключа: KEYSTORE_PASS=... sh build.sh}"
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf out; mkdir -p out/classes
[ -f release.keystore ] || keytool -genkeypair -keystore release.keystore -storepass "$KEYSTORE_PASS" -keypass "$KEYSTORE_PASS" -alias app -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=David"
aapt2 compile --dir res -o out/res.zip
aapt2 link -I $JAR --manifest AndroidManifest.xml -A assets --min-sdk-version 24 --target-sdk-version 34 --version-code 1 --version-name 1.0 -o out/base.apk out/res.zip
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -d out/classes src/kg/david/vershina/*.java
dalvik-exchange --dex --min-sdk-version=24 --output=out/classes.dex out/classes
(cd out && zip -q base.apk classes.dex)
zipalign -f 4 out/base.apk out/aligned.apk
apksigner sign --ks release.keystore --ks-pass env:KEYSTORE_PASS --out Vershina.apk out/aligned.apk
rm -rf out Vershina.apk.idsig
