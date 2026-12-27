@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "APP=%~dp0index.html"
if not exist "%APP%" goto missing
set "BROWSER="
rem Use an installed Chromium browser. Do not change Windows associations.
set "BASE=%ProgramW6432%"
if not defined BROWSER if defined BASE if exist "%BASE%\Google\Chrome\Application\chrome.exe" set "BROWSER=%BASE%\Google\Chrome\Application\chrome.exe"
set "BASE=%ProgramFiles%"
if not defined BROWSER if defined BASE if exist "%BASE%\Google\Chrome\Application\chrome.exe" set "BROWSER=%BASE%\Google\Chrome\Application\chrome.exe"
set "BASE=%ProgramFiles(x86)%"
if not defined BROWSER if defined BASE if exist "%BASE%\Google\Chrome\Application\chrome.exe" set "BROWSER=%BASE%\Google\Chrome\Application\chrome.exe"
set "BASE=%LocalAppData%"
if not defined BROWSER if defined BASE if exist "%BASE%\Google\Chrome\Application\chrome.exe" set "BROWSER=%BASE%\Google\Chrome\Application\chrome.exe"
set "BASE=%ProgramW6432%"
if not defined BROWSER if defined BASE if exist "%BASE%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%BASE%\Microsoft\Edge\Application\msedge.exe"
set "BASE=%ProgramFiles%"
if not defined BROWSER if defined BASE if exist "%BASE%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%BASE%\Microsoft\Edge\Application\msedge.exe"
set "BASE=%ProgramFiles(x86)%"
if not defined BROWSER if defined BASE if exist "%BASE%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%BASE%\Microsoft\Edge\Application\msedge.exe"
set "BASE=%LocalAppData%"
if not defined BROWSER if defined BASE if exist "%BASE%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%BASE%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER goto no_browser
start "" "%BROWSER%" "%APP%"
if errorlevel 1 goto unable
exit /b 0

:missing
echo Extract the entire ZIP first. Keep Start.cmd and index.html together.
goto stop

:no_browser
echo Google Chrome and Microsoft Edge were not found in their usual folders.
goto manual

:unable
echo The browser could not be started.
:manual
echo Open Chrome or Edge in normal mode. Press Ctrl+O and select index.html.
echo For Internet Explorer 10 or 11, try opening index.html directly.
:stop
pause
exit /b 1
