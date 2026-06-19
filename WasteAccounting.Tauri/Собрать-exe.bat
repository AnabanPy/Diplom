@echo off
setlocal EnableExtensions
cd /d "%~dp0"
if errorlevel 1 goto :err

set "OUT=%~dp0dist"
if not exist "%OUT%" mkdir "%OUT%"

echo.
echo Сборка EcoDesk для установки на других ПК (Windows x64)
echo.

call npm run tauri build
if errorlevel 1 goto :err

set "BUNDLE=%~dp0src-tauri\target\release\bundle\nsis\EcoDesk_0.1.0_x64-setup.exe"
if not exist "%BUNDLE%" goto :err

copy /Y "%BUNDLE%" "%OUT%\EcoDesk-setup.exe" >nul

echo.
echo ГОТОВО. Скопируйте на другой ПК ОДИН файл:
echo   "%OUT%\EcoDesk-setup.exe"
echo.
echo На другом ПК: запустить установщик, при необходимости разрешить в SmartScreen.
echo Нужны: Windows 10/11 64-bit, интернет, WebView2 (установщик может предложить).
echo.
pause
exit /b 0

:err
echo СБОРКА НЕ УДАЛАСЬ.
pause
exit /b 1
