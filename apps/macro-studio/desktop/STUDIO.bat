@echo off
cd /d "%TEMP%" 2>nul
if not exist "%~dp0program\studio.ps1" goto noext
powershell -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0program\studio.ps1"
if errorlevel 1 pause
exit /b
:noext
echo.
echo  [!] Drag the macro-studio folder OUT of the zip first (to the Desktop), then run STUDIO.bat
echo.
pause
