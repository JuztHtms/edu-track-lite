<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';
require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Middleware\AuthMiddleware;
use App\Models\TaskFile;
use App\Services\UploadService;

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        header('Allow: GET');
        http_response_code(405);
        exit('Method tidak diizinkan.');
    }

    $currentUser = AuthMiddleware::requireLogin();

    $taskId = $_GET['task_id'] ?? '';
    $fileId = $_GET['file_id'] ?? '';

    if (
        !is_string($taskId) ||
        !preg_match('/^[a-f0-9]{24}$/i', $taskId) ||
        !is_string($fileId) ||
        !preg_match('/^[a-f0-9]{24}$/i', $fileId)
    ) {
        http_response_code(400);
        exit('ID file atau tugas tidak valid.');
    }

    $database = require dirname(__DIR__, 2) . '/config/database.php';

    $taskFileModel = new TaskFile($database);

    $file = $taskFileModel->findForUser(
        $taskId,
        $currentUser['user_id'],
        $fileId
    );

    if (!$file) {
        http_response_code(404);
        exit('File tidak ditemukan.');
    }

    UploadService::streamDownload($file);

} catch (\Throwable $e) {
    error_log($e->getMessage());

    if (!headers_sent()) {
        http_response_code(500);
        exit('Terjadi kesalahan pada server.');
    }
}
