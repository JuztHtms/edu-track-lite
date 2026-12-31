<?php

/**
 * Shared PHP session bootstrap with proxy-aware Secure and configurable SameSite support.
 * For same-origin deployments (Vercel /api rewrite or local dev), keep SESSION_COOKIE_SAMESITE=Lax.
 * For cross-origin HTTPS deployments, set SESSION_COOKIE_SAMESITE=None (automatically enforces Secure=true).
 */

$autoloadPath = dirname(__DIR__) . '/vendor/autoload.php';
if (is_file($autoloadPath)) {
    require_once $autoloadPath;
    if (class_exists(Dotenv\Dotenv::class)) {
        Dotenv\Dotenv::createImmutable(dirname(__DIR__))->safeLoad();
    }
}

if (!function_exists('edutrack_session_cookie_options')) {
    function edutrack_session_cookie_options(): array
    {
        $readEnv = static function (string $key): string {
            $val = getenv($key);
            if ($val !== false && trim((string) $val) !== '') {
                return trim((string) $val);
            }
            if (isset($_ENV[$key]) && trim((string) $_ENV[$key]) !== '') {
                return trim((string) $_ENV[$key]);
            }
            return '';
        };

        $forwardedProto = strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || $forwardedProto === 'https'
            || ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443);

        $sameSiteRaw = ucfirst(strtolower($readEnv('SESSION_COOKIE_SAMESITE')));
        $sameSite = in_array($sameSiteRaw, ['Lax', 'Strict', 'None'], true) ? $sameSiteRaw : 'Lax';

        $secureEnv = strtolower($readEnv('SESSION_COOKIE_SECURE'));
        if ($secureEnv === 'true' || $secureEnv === '1') {
            $secure = true;
        } elseif ($secureEnv === 'false' || $secureEnv === '0') {
            $secure = false;
        } else {
            $secure = $isHttps;
        }

        // Modern browsers reject SameSite=None cookies unless Secure=true.
        if ($sameSite === 'None') {
            $secure = true;
        }

        return [
            'lifetime' => 0,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => $sameSite
        ];
    }
}

if (!function_exists('edutrack_start_session')) {
    function edutrack_start_session(): void
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_set_cookie_params(edutrack_session_cookie_options());
            session_start();
        }
    }
}
