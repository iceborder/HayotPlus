@echo off
setlocal EnableExtensions
pushd "%~dp0" || exit /b 1

where /q uv.exe || goto :missing_tools
where /q node.exe || goto :missing_tools
where /q npm.cmd || goto :missing_tools

echo Preparing the local Django environment...
uv run --project backend --locked python backend/demo.py --init-env || goto :failed

echo Installing locked web dependencies...
call npm.cmd --prefix clients/web ci --prefer-offline --no-audit --no-fund || goto :failed

echo Building the web client...
call npm.cmd --prefix clients/web run build || goto :failed

start "HayotPlus Web" /d "%CD%" "%ComSpec%" /d /k "npm.cmd --prefix clients/web start"
if errorlevel 1 goto :failed

title HayotPlus Backend
uv run --project backend --locked python backend/demo.py || goto :failed
popd
exit /b 0

:missing_tools
echo Install uv and a supported version of Node.js with npm, then add them to PATH.

:failed
echo HayotPlus setup failed. See the error above.
popd
pause
exit /b 1
