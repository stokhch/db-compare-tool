@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem В готовой сборке Node.js лежит в папке node
if exist node\node.exe (
  start "" http://localhost:3700
  node\node.exe server\index.js
  pause
  goto :eof
)
if not exist node_modules (
  echo Первая установка зависимостей...
  call npm run setup || goto :err
)
if not exist client\dist (
  call npm run build || goto :err
)
start "" http://localhost:3700
node server\index.js
goto :eof
:err
echo Ошибка установки. Проверьте, что установлен Node.js 18+ (https://nodejs.org)
pause
