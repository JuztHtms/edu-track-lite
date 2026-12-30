<?php

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

$resolveEnv = static function (string $key): string {
    $processValue = getenv($key);
    if ($processValue !== false && trim((string) $processValue) !== '') {
        return trim((string) $processValue);
    }

    if (isset($_ENV[$key]) && trim((string) $_ENV[$key]) !== '') {
        return trim((string) $_ENV[$key]);
    }

    if (isset($_SERVER[$key]) && trim((string) $_SERVER[$key]) !== '') {
        return trim((string) $_SERVER[$key]);
    }

    return '';
};

$uri = $resolveEnv('MONGODB_URI');
$dbName = $resolveEnv('MONGODB_DATABASE');

if ($uri === '' || $dbName === '') {
    throw new RuntimeException('Konfigurasi MONGODB_URI dan MONGODB_DATABASE wajib diisi.');
}

$cacheKey = $uri . '|' . $dbName;

if (!isset($GLOBALS['__edutrack_databases'][$cacheKey])) {
    $client = new MongoDB\Client($uri);
    $GLOBALS['__edutrack_databases'][$cacheKey] = $client->selectDatabase($dbName);
}

return $GLOBALS['__edutrack_databases'][$cacheKey];
