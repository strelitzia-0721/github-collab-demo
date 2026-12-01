<?php
/**
 * 办公台：Vben 生产构建静态服务 + /ea-api 反向代理。
 *
 * 用法（docroot 指向 apps/web-antd/dist）：
 *   php -S 0.0.0.0:5666 -t apps/web-antd/dist serve.php
 */
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';

if (strpos($uri, '/ea-api/') === 0) {
    $token = '';
    $envFile = __DIR__ . '/apps/web-antd/.env.development.local';

    if (is_file($envFile)) {
        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            if (strpos($line, 'EA_API_TOKEN=') === 0) {
                $token = trim(substr($line, strlen('EA_API_TOKEN=')));
            }
        }
    }

    $query = $_SERVER['QUERY_STRING'] ?? '';
    $target = 'http://127.0.0.1:8080/api' . substr($uri, strlen('/ea-api')) . ($query !== '' ? '?' . $query : '');

    $headers = ['Authorization: Bearer ' . $token, 'Content-Type: application/json'];

    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $headers[0] = 'Authorization: ' . $_SERVER['HTTP_AUTHORIZATION'];
    }

    $ch = curl_init($target);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $_SERVER['REQUEST_METHOD'] ?? 'GET',
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 20,
    ]);

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        curl_setopt($ch, CURLOPT_POSTFIELDS, file_get_contents('php://input'));
    }

    $body = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    http_response_code($code ?: 502);
    header('Content-Type: application/json; charset=utf-8');
    echo $body ?? '{"message":"upstream error"}';
    return true;
}

$dist = __DIR__ . '/apps/web-antd/dist';

if ($uri !== '/' && is_file($dist . $uri)) {
    return false;
}

if (is_file($dist . '/index.html')) {
    header('Content-Type: text/html; charset=utf-8');
    readfile($dist . '/index.html');
} else {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "前端尚未构建，请先执行：cd office-desk/admin && pnpm build:antd";
}

return true;