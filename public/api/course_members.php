<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Controllers\CourseController;
use App\Exceptions\HttpException;
use App\Middleware\AuthMiddleware;

try {
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        header('Allow: GET');
        http_response_code(405);

        echo json_encode([
            'success' => false,
            'message' => 'Method tidak diizinkan.'
        ]);

        exit;
    }

    $currentUser = AuthMiddleware::requireLogin();

    $courseId = $_GET['course_id'] ?? '';
    if (!is_string($courseId) || !preg_match('/^[a-f0-9]{24}$/i', $courseId)) {
        http_response_code(400);

        echo json_encode([
            'success' => false,
            'message' => 'ID mata kuliah tidak valid.'
        ]);

        exit;
    }

    $database = require dirname(__DIR__, 2) . '/config/database.php';
    $controller = new CourseController($database);

    $members = $controller->members($courseId, $currentUser['user_id']);

    echo json_encode([
        'success' => true,
        'count' => count($members),
        'data' => $members
    ], JSON_UNESCAPED_UNICODE);
} catch (HttpException $e) {
    http_response_code($e->getStatusCode());

    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
} catch (InvalidArgumentException $e) {
    http_response_code(422);

    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'message' => 'Terjadi kesalahan pada server.'
    ]);
}
