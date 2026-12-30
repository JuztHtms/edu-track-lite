<?php

$autoloadPath = dirname(__DIR__) . '/vendor/autoload.php';
if (is_file($autoloadPath)) {
    require_once $autoloadPath;
    if (class_exists(Dotenv\Dotenv::class)) {
        Dotenv\Dotenv::createImmutable(dirname(__DIR__))->safeLoad();
    }
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

if ($origin !== '') {
    $configuredOrigins = $_ENV['FRONTEND_ORIGIN'] ?? getenv('FRONTEND_ORIGIN') ?: '';
    $allowedOrigins = array_values(array_filter(array_map('trim', explode(',', (string) $configuredOrigins))));
    $isLocalDevOrigin = (bool) preg_match('/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/', $origin);

    if (in_array($origin, $allowedOrigins, true) || (empty($allowedOrigins) && $isLocalDevOrigin)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Accept, X-Requested-With');
        header('Vary: Origin');
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
