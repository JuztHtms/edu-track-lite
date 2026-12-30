<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Controllers\TaskController;
use App\Exceptions\HttpException;
use App\Middleware\AuthMiddleware;

try {
    $currentUser = AuthMiddleware::requireLogin();
    $database = require dirname(__DIR__, 2) . '/config/database.php';
    $controller = new TaskController($database);

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    // GET: Mengambil semua tugas
    if ($method === 'GET') {
        $tasks = $controller->index($currentUser['user_id']);

        echo json_encode([
            'success' => true,
            'count' => count($tasks),
            'data' => $tasks
        ], JSON_UNESCAPED_UNICODE);

        exit;
    }

    // POST: Membuat tugas baru
    if ($method === 'POST') {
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

        $data['created_by'] = $currentUser['user_id'];

        if (($data['task_type'] ?? '') === 'individual') {
            $data['owner_id'] = $currentUser['user_id'];
        } else {
            $data['owner_id'] = null;
        }

        $taskId = $controller->store($data);

        http_response_code(201);

        echo json_encode([
            'success' => true,
            'message' => 'Tugas berhasil dibuat.',
            'task_id' => $taskId
        ]);

        exit;
    }
    // PUT: Memperbarui tugas
if ($method === 'PUT') {

    $id = $_GET['id'] ?? '';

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

$updated = $controller->update(
    $id,
    $data,
    $currentUser['user_id']
);
    if (!$updated) {
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'message' => 'Tugas tidak ditemukan.'
        ]);
        exit;
    }

    echo json_encode([
        'success' => true,
        'message' => 'Tugas berhasil diperbarui.'
    ]);

    exit;
}
// DELETE: Menghapus tugas secara soft delete
if ($method === 'DELETE') {

    $id = $_GET['id'] ?? '';

   $deleted = $controller->delete(
    $id,
    $currentUser['user_id']
);

    if (!$deleted) {
        http_response_code(404);

        echo json_encode([
            'success' => false,
            'message' => 'Tugas tidak ditemukan.'
        ]);

        exit;
    }

    echo json_encode([
        'success' => true,
        'message' => 'Tugas berhasil dihapus.'
    ]);

    exit;
}
    // Method selain GET dan POST
    header('Allow: GET, POST, PUT, DELETE');
    http_response_code(405);

    echo json_encode([
        'success' => false,
        'message' => 'Method tidak diizinkan.'
    ]);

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
    ]);

} catch (Throwable $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'message' => 'Terjadi kesalahan pada server.'
    ]);
}