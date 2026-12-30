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

    $database = require dirname(__DIR__, 2) . '/config/database.php';
    $controller = new CourseController($database);

    $courses = $controller->myCourses($currentUser['user_id']);

    echo json_encode([
        'success' => true,
        'count' => count($courses),
        'data' => $courses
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
