<?php
/**
 * 办公台统一入口（单端口 8080）：
 *   /             Easy!Appointments 前台
 *   /login        EA 后台
 *   /admin/...    Vben 管理台（生产构建静态文件）
 *   /ea-api/...   代理到 EA 的 /api/...（注入服务端 API Token）
 */
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

// 兼容带 index.php 的旧链接（EA 的 siteUrl() 会生成 /index.php/...）
if (strpos($path, '/index.php') === 0) {
    $rewritten = substr($path, strlen('/index.php'));

    if ($rewritten === '' || $rewritten === false) {
        $rewritten = '/';
    }

    // 必须保留查询字符串，否则 service_id 等参数会丢失
    $queryString = $_SERVER['QUERY_STRING'] ?? '';
    $_SERVER['REQUEST_URI'] = $rewritten . ($queryString !== '' ? '?' . $queryString : '');
    $path = $rewritten;
}

// ---------- Vben 管理台 ----------
$adminPrefix = '/admin';

if ($path === $adminPrefix || strpos($path, $adminPrefix . '/') === 0) {
    $dist = dirname(__DIR__) . '/admin/apps/web-antd/dist';
    $sub = substr($path, strlen($adminPrefix));
    $file = $dist . ($sub === '' || $sub === '/' ? '/index.html' : $sub);

    if (is_file($file)) {
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));

        $mimes = [
            'css' => 'text/css; charset=utf-8',
            'js' => 'application/javascript; charset=utf-8',
            'mjs' => 'application/javascript; charset=utf-8',
            'json' => 'application/json; charset=utf-8',
            'html' => 'text/html; charset=utf-8',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'svg' => 'image/svg+xml',
            'ico' => 'image/x-icon',
            'woff' => 'font/woff',
            'woff2' => 'font/woff2',
            'ttf' => 'font/ttf',
            'map' => 'application/json; charset=utf-8',
            'txt' => 'text/plain; charset=utf-8',
        ];

        header('Content-Type: ' . ($mimes[$ext] ?? 'application/octet-stream'));
        readfile($file);

        return true;
    }

    // 带扩展名的资源找不到就返回 404，避免把 HTML 当 JS
    if (pathinfo($path, PATHINFO_EXTENSION) !== '') {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Not Found: ' . $path;

        return true;
    }

    // SPA 回退到 index.html
    if (is_file($dist . '/index.html')) {
        header('Content-Type: text/html; charset=utf-8');
        readfile($dist . '/index.html');
    } else {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        echo '管理台尚未构建：cd office-desk/admin && pnpm build:antd';
    }

    return true;
}

// ---------- EA API 代理 ----------
if (strpos($path, '/ea-api/') === 0) {
    $token = '';
    $envFile = dirname(__DIR__) . '/admin/apps/web-antd/.env.development.local';

    if (is_file($envFile)) {
        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            if (strpos($line, 'EA_API_TOKEN=') === 0) {
                $token = trim(substr($line, strlen('EA_API_TOKEN=')));
            }
        }
    }

    $_SERVER['REQUEST_URI'] = '/api' . substr($path, strlen('/ea-api'));

    // 只在浏览器没带 Authorization 时才补服务端 Token；
    // 带了（登录后的用户 JWT）必须原样透传，否则 /auth/me 会 401。
    if ($token !== '' && empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $token;
    }

    require __DIR__ . '/index.php';

    return true;
}

// ---------- EA 自身静态资源 / 路由 ----------
if ($path !== '/' && is_file(__DIR__ . $path)) {
    return false;
}

require __DIR__ . '/index.php';

return true;