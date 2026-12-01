@echo off
chcp 65001 >nul
set PHP=C:\Users\29376\AppData\Local\Microsoft\WinGet\Packages\PHP.PHP.8.3_Microsoft.Winget.Source_8wekyb3d8bbwe\php.exe
set MYSQLD=C:\mysql-8.0.46-winx64\bin\mysqld.exe
set TERM=%LOCALAPPDATA%\ea-dev\my.ini
set CLI=%LOCALAPPDATA%\Programs\HBuilderX\HBuilderX\cli.exe
set ROOT=%~dp0

echo [1/5] 开发 MySQL (3307)...
start "ea-mysql" /min "%MYSQLD%" --defaults-file="%TERM%"
timeout /t 5 >nul

echo [2/5] Easy!Appointments (8080)...
start "ea-php" /min "%PHP%" -S 127.0.0.1:8080 -t "%ROOT%backend" "%ROOT%backend\router.php"

echo [3/5] Vben Admin (5666)...
start "vben-admin" cmd /k "cd /d %ROOT%admin && pnpm dev:antd"

echo [4/5] uni-app x 手机端 (5173，需要 HBuilderX)...
if exist "%CLI%" (
  start "" "%CLI%" open
  timeout /t 15 >nul
  "%CLI%" project open --path "%ROOT%mobile\src"
  start "uni-app" cmd /k ""%CLI%" launch web --project "%ROOT%mobile\src""
) else (
  echo   未找到 HBuilderX，跳过手机端
)

echo [5/5] 办公台入口 (9000)...
start "portal" /min "%PHP%" -S 127.0.0.1:9000 -t "%ROOT%portal"

timeout /t 5 >nul
start "" http://localhost:9000
echo.
echo   办公台入口   http://localhost:9000
echo   员工预约     http://localhost:8080
echo   预约后台     http://localhost:8080/login   (administrator / administrator)
echo   管理台       http://localhost:5666/office/appointments   (vben / 123456)
echo   手机端       http://localhost:5173/web/
echo.
pause