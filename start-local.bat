@echo off
cd /d "%~dp0"
set PYTHONUTF8=1
echo Starting HOD... keep this window open.
where py >nul 2>nul
if %errorlevel%==0 (
  py serve.py 8080
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    python serve.py 8080
  ) else (
    echo Python was not found. Install it from python.org ^(tick "Add Python to PATH"^), or run start-node.bat if you have Node.js.
  )
)
echo.
echo Server stopped. Message above shows the reason.
pause
