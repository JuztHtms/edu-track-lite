<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Controllers\CourseController;
use App\Exceptions\HttpException;
use App\Middleware\AuthMiddleware;

try {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        http_response_code(405);

        echo json_encode([
            'success' => false,
            'message' => 'Method tidak diizinkan.'
        ]);

        exit;
    }

    $currentUser = AuthMiddleware::requireLogin();

    try {
        $data = json_decode(
            file_get_contents('php://input'),
            true,
            512,
            JSON_THROW_ON_ERROR
        );
    } catch (JsonException $e) {
        http_response_code(400);

        echo json_encode([
            'success' => false,
            'message' => 'Format JSON tidak valid.'
        ]);

        exit;
    }

    if (!is_array($data)) {
        http_response_code(400);

        echo json_encode([
            'success' => false,
            'message' => 'Data harus berbentuk JSON object.'
        ]);

        exit;
    }

    // Never trust user ownership or course_type fields from client payload.
    unset($data['created_by'], $data['owner_id'], $data['user_id'], $data['course_type'], $data['join_code']);

    $database = require dirname(__DIR__, 2) . '/config/database.php';
    $controller = new CourseController($database);

    $course = $controller->createCustomCourse($data, $currentUser['user_id']);

    http_response_code(201);

    echo json_encode([
        'success' => true,
        'message' => 'Mata kuliah kustom berhasil dibuat.',
        'data' => $course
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
