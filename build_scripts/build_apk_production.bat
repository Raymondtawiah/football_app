@echo off
echo Building Real Galaxy FC - PRODUCTION APK (Live Key)
echo.
echo WARNING: This will build with LIVE Paystack key for production use!
echo.
flutter build apk --dart-define=PAYSTACK_SECRET_KEY=%PAYSTACK_LIVE_KEY%
echo.
echo Build completed: build\app\outputs\flutter-apk\app-release.apk
pause
