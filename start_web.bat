@echo off
rem IHSI 2027 - Solar park location DSS: starts a small local web server over the web\ folder and opens the browser.
rem Needs only Windows PowerShell (part of Windows); no Python or installation.
rem The server runs while this window is open. Stop: close the window or press Ctrl+C.
rem Optional argument = URL query, e.g.:  start_web.bat "?view=3&lang=cs"
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_web.ps1" -Port 8765 -Query "%~1"
if errorlevel 1 pause
