@echo off
setlocal
cd /d "%~dp0"

set "URL=http://127.0.0.1:8080/"
set "PY=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%URL%' -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1"
if not errorlevel 1 (
  start "" "%URL%"
  exit /b 0
)

if not exist "%PY%" (
  echo Study Task app could not find a working Python runtime.
  echo Install Python 3, then run: python serve.py
  pause
  exit /b 1
)

start "Study Task Server" "%PY%" serve.py
timeout /t 2 /nobreak >nul
start "" "%URL%"
exit /b 0
