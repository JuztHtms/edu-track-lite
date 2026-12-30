<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);

    echo json_encode([
        'success' => false,
        'message' => 'Method tidak diizinkan.'
    ]);
    exit;
}

$id = $_GET['id'] ?? '';

if (!is_string($id) || !preg_match('/^[a-f0-9]{24}$/i', $id)) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'message' => 'ID tugas tidak valid.'
    ]);
    exit;
}

try {
    $root = dirname(__DIR__, 2);

    require_once $root . '/vendor/autoload.php';

    // Memeriksa session login
    $currentUser = \App\Middleware\AuthMiddleware::requireLogin();

    $db = require $root . '/config/database.php';

    $controller = new \App\Controllers\TaskController($db);

    // Mengambil detail sesuai hak akses pengguna
    $task = $controller->show(
        $id,
        $currentUser['user_id']
    );

    if ($task === null) {
        http_response_code(404);

        echo json_encode([
            'success' => false,
            'message' => 'Tugas tidak ditemukan.'
        ]);
        exit;
    }

    echo json_encode([
        'success' => true,
        'data' => $task
    ], JSON_PRETTY_PRINT);

} catch (Throwable $e) {
    error_log($e->getMessage());

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'message' => 'Terjadi kesalahan pada server.'
    ]);
}