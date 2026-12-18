@echo off
rem Сборка ХОД.exe на Windows (нужен Python 3.11+). Результат: dist\ХОД.exe
pip install pyinstaller pywebview || exit /b 1
pyinstaller --noconfirm --onefile --windowed --name "HOD" ^
  --add-data "index.html;." --add-data "manifest.webmanifest;." --add-data "sw.js;." ^
  --add-data "icon.svg;." --add-data "css;css" --add-data "js;js" --add-data "engine;engine" ^
  --add-data "assets;assets" --add-data "licenses;licenses" desktop.py
echo Готово: dist\HOD.exe
