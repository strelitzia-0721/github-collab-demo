<?php
// 办公台门户：静态页面 + /ea-api 反代到 Easy!Appointments（注入 API Token）
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';

if (in_array($uri, ['/companion.html', '/elder.html', '/family.html', '/student.html', '/companion-entry.html'], true)) {
    $origin = getenv('COMPANION_PUBLIC_ORIGIN');

    if (!$origin) {
        $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';

        if (preg_match('/^(.*)-\d+\.app\.github\.dev$/i', $host, $matches)) {
            // Codespaces：换成 18960 端口的公网域名
            $origin = 'https://' . $matches[1] . '-18960.app.github.dev';
        } else {
            $origin = 'http://' . $host . ':18960';
        }
    }

    header('Location: ' . rtrim($origin, '/') . ($uri === '/companion.html' ? '/' : $uri));
    return true;
}
if (strpos($uri, '/ea-api/') === 0) {
    $tokenFile = getenv('LOCALAPPDATA') . '/ea-dev/api-token.txt';
    $token = is_file($tokenFile) ? trim(file_get_contents($tokenFile)) : '';
    $adminEnvFile = dirname(__DIR__) . '/admin/apps/web-antd/.env.development.local';

    if ($token === '' && is_file($adminEnvFile)) {
        foreach (file($adminEnvFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            if (strpos($line, 'EA_API_TOKEN=') === 0) {
                $token = trim(substr($line, strlen('EA_API_TOKEN=')));
                break;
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

return false;
