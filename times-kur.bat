@echo off
setlocal
set "HEDEF=%~dp0js\times.js"
if not exist "%~dp0js\" (
  echo js klasoru bulunamadi. Once ZIP dosyasini bir klasore cikarin.
  pause
  exit /b 1
)
powershell -NoProfile -Command "$ErrorActionPreference='Stop'; try { $f=$env:WINDIR+'\Fonts\'; $n=[Convert]::ToBase64String([IO.File]::ReadAllBytes($f+'times.ttf')); $k=[Convert]::ToBase64String([IO.File]::ReadAllBytes($f+'timesbd.ttf')); [IO.File]::WriteAllText($env:HEDEF, 'const TIMES_FONT={''Regular.ttf'':'''+$n+''',''Bold.ttf'':'''+$k+'''};') } catch { Write-Host $_.Exception.Message; exit 1 }"
if errorlevel 1 (
  echo.
  echo KURULAMADI. Yukaridaki hata mesajinin ekran goruntusunu alin.
) else (
  echo TAMAM. Times New Roman eklendi. Acik sayfayi Ctrl+F5 ile yenileyin.
)
pause
