@echo off
cd /d "%~dp0"
echo Starting HOD with Node.js: http://localhost:8080
call npx --yes http-server -p 8080 -c-1 -o .
pause
