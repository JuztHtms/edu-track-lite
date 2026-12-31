<?php

namespace App\Middleware;

require_once dirname(__DIR__, 2) . '/config/session.php';

class AuthMiddleware
{
    public static function requireLogin(): array
    {
        edutrack_start_session();

        if (empty($_SESSION['user_id'])) {
            http_response_code(401);

            echo json_encode([
                'success' => false,
                'message' => 'Silakan login terlebih dahulu.'
            ]);

            exit;
        }

        return [
            'user_id' => $_SESSION['user_id'],
            'role' => $_SESSION['user_role'],
            'name' => $_SESSION['user_name']
        ];
    }
}