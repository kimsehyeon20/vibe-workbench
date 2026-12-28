@echo off
cd /d "%TEMP%" 2>nul
if not exist "%~dp0program\studio.ps1" goto noext
set "OWN=%~dp0program\python"
if not exist "%OWN%\pythonw.exe" goto ps
"%OWN%\python.exe" -c "import ctypes, json, ssl" >nul 2>nul || goto ps
start "" "%OWN%\pythonw.exe" "%~dp0MacroStudio.pyw"
exit /b
:ps
powershell -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0program\studio.ps1"
if errorlevel 1 pause
exit /b
:noext
echo.
echo  [!] Drag the macro-studio folder OUT of the zip first (to the Desktop), then run STUDIO.bat
echo.
pause
