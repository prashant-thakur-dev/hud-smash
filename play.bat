@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
echo Close this window to stop the game.
call npm run dev
pause
