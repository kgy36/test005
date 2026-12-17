@echo off
cd /d "%~dp0"
start "" http://localhost:3000
node scripts\dev-server.js
