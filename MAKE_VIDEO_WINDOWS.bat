@echo off
setlocal enabledelayedexpansion
title Kukade Residency - make the 720p videos
cd /d "%~dp0"

rem ---------------------------------------------------------------------------
rem  Double-click this file to make the 3-minute Kukade Residency videos (720p).
rem  Works on laptops with Intel UHD graphics (uses Blender's fast Eevee renderer).
rem  If Blender is installed somewhere unusual, put the full path to blender.exe here:
set "BLENDER="
rem ---------------------------------------------------------------------------

if not defined BLENDER (
  for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do (
    if exist "%%D\blender.exe" set "BLENDER=%%D\blender.exe"
  )
)
if not defined BLENDER (
  echo.
  echo Blender was not found. Install Blender 4.2 or newer from https://www.blender.org/download/
  echo then double-click this file again.
  pause
  exit /b 1
)
for %%F in ("%BLENDER%") do set "BLDIR=%%~dpF"
set "PY="
for /d %%V in ("%BLDIR%*") do (
  if exist "%%V\python\bin\python.exe" set "PY=%%V\python\bin\python.exe"
)
if not defined PY (
  where python >nul 2>nul && set "PY=python"
)
if not defined PY (
  echo Could not find Python inside Blender at %BLDIR%. Please install Python 3 from https://www.python.org
  pause
  exit /b 1
)

where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo.
  echo ffmpeg ^(the program that joins the pictures into an MP4^) is not installed.
  echo Trying to install it with winget...
  winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements
  echo.
  echo If that worked, CLOSE this window and double-click this file again.
  echo If it did not, see FINAL_REPORT.md section 6 for how to install ffmpeg by hand.
  pause
  exit /b 1
)

if not exist "export\kukade.glb" (
  echo.
  echo The 3D model export\kukade.glb is missing.
  echo Download kukade.glb from the project files and put it in the "export" folder next to this file.
  pause
  exit /b 1
)

echo.
echo Blender: %BLENDER%
echo.
echo   1  Test this laptop's speed first ^(3 frames, about 5 to 15 minutes^)
echo   2  Make BOTH videos: horizontal 1280x720 and vertical 720x1280 for WhatsApp
echo   3  Make only the horizontal video
echo   4  Make only the vertical video ^(statuses and stories^)
echo.
set /p CHOICE="Type 1, 2, 3 or 4 and press Enter: "

set "ARGS=--quality fast720"
if "%CHOICE%"=="1" set "ARGS=%ARGS% --estimate"
if "%CHOICE%"=="3" set "ARGS=%ARGS% --only horizontal"
if "%CHOICE%"=="4" set "ARGS=%ARGS% --only vertical"

echo.
echo Starting. Keep the laptop plugged in and do not let it sleep.
echo You can close this window at any time; run this file again and it continues where it stopped.
echo.
"%PY%" render_film.py --blender "%BLENDER%" %ARGS%
echo.
if errorlevel 1 (
  echo Something went wrong. Scroll up to read the message.
) else (
  echo Finished. The videos are in the "renders" folder.
  if exist renders start "" renders
)
pause
