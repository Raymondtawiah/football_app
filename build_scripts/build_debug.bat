@echo off
echo Building Real Galaxy FC - DEBUG APK (Test Key)
echo.
echo Using TEST Paystack key for development/debug builds
echo.
flutter build apk --dart-define=PAYSTACK_SECRET_KEY=%PAYSTACK_TEST_KEY%
echo.
echo Debug build completed: build\app\outputs\flutter-apk\app-debug.apk
pause
