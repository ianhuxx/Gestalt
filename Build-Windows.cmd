@echo off
setlocal
cd /d "%~dp0"
where cmake >nul 2>nul || (echo Install CMake 3.22+ and Visual Studio 2022 Desktop development with C++. & goto :fail)
cmake -S . -B build-win -A x64 %* || goto :fail
cmake --build build-win --config Release --parallel 3 || goto :fail
ctest --test-dir build-win -C Release -V --timeout 90 || goto :fail
if not exist build-win\Gestalt_artefacts\Release\Standalone\Gestalt.exe goto :fail
if not exist build-win\Gestalt_artefacts\Release\VST3\Gestalt.vst3 goto :fail
echo Built VST3 and standalone. Copy Gestalt.vst3 to your VST3 folder.
echo %CD%\build-win\Gestalt_artefacts\Release\Standalone
echo %CD%\build-win\Gestalt_artefacts\Release\VST3
if not defined CI pause
exit /b 0
:fail
echo Build or validation did not complete. See BUILD.md.
if not defined CI pause
exit /b 1
