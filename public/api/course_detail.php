<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Controllers\CourseController;
use App\Exceptions\HttpException;
use App\Middleware\AuthMiddleware;

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if (!in_array($method, ['GET', 'DELETE'], true)) {
        header('Allow: GET, DELETE');
        http_response_code(405);

        echo json_encode([
            'success' => false,
            'message' => 'Method tidak diizinkan.'
        ]);

        exit;
    }

    $currentUser = AuthMiddleware::requireLogin();

    $id = $_GET['id'] ?? '';
    if (!is_string($id) || !preg_match('/^[a-f0-9]{24}$/i', $id)) {
        http_response_code(400);

        echo json_encode([
            'success' => false,
            'message' => 'ID mata kuliah tidak valid.'
        ]);

        exit;
    }

    $database = require dirname(__DIR__, 2) . '/config/database.php';
    $controller = new CourseController($database);

    if ($method === 'DELETE') {
        $result = $controller->deleteCustomCourse($id, $currentUser['user_id']);

        echo json_encode([
            'success' => true,
            'message' => 'Mata kuliah kustom berhasil dihapus.',
            'data' => $result
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    $course = $controller->detail($id, $currentUser['user_id']);

    echo json_encode([
        'success' => true,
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
