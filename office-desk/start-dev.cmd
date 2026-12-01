@echo off
REM 启动办公预约系统开发环境（MySQL 3307 + PHP 8080）
start "ea-mysql" /min "C:\mysql-8.0.46-winx64\bin\mysqld.exe" --defaults-file="C:\Users\29376\AppData\Local\ea-dev\my.ini"
timeout /t 5 >nul
start "ea-php" /min "C:\Users\29376\AppData\Local\Microsoft\WinGet\Packages\PHP.PHP.8.3_Microsoft.Winget.Source_8wekyb3d8bbwe\php.exe" -S 127.0.0.1:8080 -t "C:\Users\29376\Documents\deepseek-harness\default-workspace\office-desk\backend" "C:\Users\29376\Documents\deepseek-harness\default-workspace\office-desk\backend\router.php"
echo.
echo 已启动：
echo   前台 http://localhost:8080
echo   后台 http://localhost:8080/backend
echo   MySQL 127.0.0.1:3307  (库 easyappointments / 用户 ea)
pause
