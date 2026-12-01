@echo off
chcp 65001 >nul
REM 快速模式：生产构建 + 静态服务（首屏秒开）
set PHP=C:\Users\29376\AppData\Local\Microsoft\WinGet\Packages\PHP.PHP.8.3_Microsoft.Winget.Source_8wekyb3d8bbwe\php.exe
set MYSQLD=C:\mysql-8.0.46-winx64\bin\mysqld.exe
set TERM=%LOCALAPPDATA%\ea-dev\my.ini
set ROOT=%~dp0
set DIST=%ROOT%admin\apps\web-antd\dist

echo [0/4] 启动 MySQL (3307)...
start "ea-mysql" /min "%MYSQLD%" --defaults-file="%TERM%"
timeout /t 5 >nul

if not exist "%DIST%\index.html" (
  echo [1/4] 首次构建前端，约 2-3 分钟...
  pushd "%ROOT%admin"
  call pnpm build:antd
  popd
) else (
  echo [1/4] 已有构建产物，跳过构建
)

echo [2/4] Easy!Appointments :8080
start "ea-php" /min "%PHP%" -S 0.0.0.0:8080 -t "%ROOT%backend" "%ROOT%backend\router.php"

echo [3/4] 办公台门户 :9000
start "ea-portal" /min "%PHP%" -S 0.0.0.0:9000 -t "%ROOT%portal" "%ROOT%portal\router.php"

echo [4/4] Vben 管理台 :5666（静态）
start "vben-static" /min "%PHP%" -S 0.0.0.0:5666 -t "%DIST%" "%ROOT%admin\serve.php"

timeout /t 3 >nul
start "" http://localhost:9000
echo.
echo   办公台   http://localhost:9000
echo   预约     http://localhost:8080
echo   管理台   http://localhost:5666  (秒开)
echo.
pause