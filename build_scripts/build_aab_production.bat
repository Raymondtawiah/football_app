@echo off
echo Building Real Galaxy FC - PRODUCTION AAB (Live Key)
echo.
echo WARNING: This will build with LIVE Paystack key for production use!
echo This AAB file is for Google Play Store submission.
echo.
flutter build appbundle --dart-define=PAYSTACK_SECRET_KEY=%PAYSTACK_LIVE_KEY%
echo.
echo Build completed: build\app\outputs\bundle\release\app-release.aab
pause
