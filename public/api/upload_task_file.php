<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Middleware\AuthMiddleware;
use App\Models\Task;
use App\Models\TaskFile;
use App\Services\UploadService;

$fileInfo = null;

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        http_response_code(405);
        echo json_encode([
            'success' => false,
            'message' => 'Method tidak diizinkan.'
        ]);
        exit;
    }

    $currentUser = AuthMiddleware::requireLogin();

    $taskId = $_POST['task_id'] ?? '';

    if (
        !is_string($taskId) ||
        !preg_match('/^[a-f0-9]{24}$/i', $taskId)
    ) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
    }

    if (!isset($_FILES['file'])) {
        throw new \InvalidArgumentException('Pilih file terlebih dahulu.');
    }

    $database = require dirname(__DIR__, 2) . '/config/database.php';

    $taskModel = new Task($database);

    $task = $taskModel->findByIdForUser(
        $taskId,
        $currentUser['user_id']
    );

    if (!$task || $task->task_type !== 'individual') {
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'message' => 'Tugas tidak ditemukan.'
        ]);
        exit;
    }

    $fileInfo = UploadService::saveUploadedFile(
        $_FILES['file'],
        'task_files',
        $currentUser['user_id'],
        $taskId
    );

    $taskFileModel = new TaskFile($database);

    try {
        $saved = $taskFileModel->addForUser(
            $taskId,
            $currentUser['user_id'],
            $fileInfo
        );

        if (!$saved) {
            throw new \RuntimeException('File gagal ditambahkan ke tugas.');
        }
    } catch (\Throwable $e) {
        UploadService::removeStoredFile($fileInfo['relative_path']);
        throw $e;
    }

    http_response_code(201);

    echo json_encode([
        'success' => true,
        'message' => 'File tugas berhasil diunggah.',
        'file' => [
            'file_id' => $fileInfo['file_id'],
            'name' => $fileInfo['original_name'],
            'mime_type' => $fileInfo['mime_type'],
            'size' => $fileInfo['size']
        ]
    ]);

} catch (\InvalidArgumentException $e) {
    http_response_code(422);
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ]);

} catch (\Throwable $e) {
    error_log($e->getMessage());

    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Terjadi kesalahan pada server.'
    ]);
}
