<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Middleware\AuthMiddleware;
use App\Models\Task;
use App\Models\Submission;

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        header('Allow: GET');
        http_response_code(405);

        echo json_encode([
            'success' => false,
            'message' => 'Method tidak diizinkan.'
        ]);
        exit;
    }

    $currentUser = AuthMiddleware::requireLogin();

    $taskId = $_GET['task_id'] ?? '';

    if (
        !is_string($taskId) ||
        !preg_match('/^[a-f0-9]{24}$/i', $taskId)
    ) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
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

    $submissionModel = new Submission($database);

    $history = $submissionModel->findHistoryForUser(
        $taskId,
        $currentUser['user_id']
    );

    $data = [];

    foreach ($history as $item) {
        $files = [];

        foreach ($item->files ?? [] as $file) {
            $files[] = [
                'file_id' => $file->file_id ?? null,
                'name' => $file->original_name ?? null,
                'mime_type' => $file->mime_type ?? null,
                'size' => $file->size ?? null
            ];
        }

        $data[] = [
            'submission_id' => (string) $item->_id,
            'version' => $item->version,
            'answer_text' => $item->answer_text,
            'status' => $item->status,
            'submitted_at' => $item->submitted_at,
            'files' => $files
        ];
    }

    echo json_encode([
        'success' => true,
        'count' => count($data),
        'data' => $data
    ], JSON_PRETTY_PRINT);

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
