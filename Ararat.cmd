@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 4187 -State Listen -ErrorAction SilentlyContinue)) { Start-Process node -ArgumentList 'server.cjs' -WindowStyle Hidden; Start-Sleep -Milliseconds 800 }"
start "" http://127.0.0.1:4187/
