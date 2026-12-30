<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Middleware\AuthMiddleware;
use App\Models\Task;
use App\Models\Submission;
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
    $answerText = trim($_POST['answer_text'] ?? '');

    if (
        !is_string($taskId) ||
        !preg_match('/^[a-f0-9]{24}$/i', $taskId)
    ) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
    }

    if (strlen($answerText) > 10000) {
        throw new \InvalidArgumentException(
            'Jawaban maksimal 10.000 karakter.'
        );
    }

    if (!isset($_FILES['file'])) {
        throw new \InvalidArgumentException(
            'File jawaban wajib diunggah.'
        );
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

    // Simpan file jawaban
    $fileInfo = UploadService::saveUploadedFile(
        $_FILES['file'],
        'submissions',
        $currentUser['user_id'],
        $taskId
    );

    $submissionModel = new Submission($database);

    try {
        $result = $submissionModel->createForTask(
            $taskId,
            $currentUser['user_id'],
            $answerText,
            $fileInfo
        );
    } catch (\Throwable $e) {
        UploadService::removeStoredFile($fileInfo['relative_path']);
        throw $e;
    }

    http_response_code(201);

    echo json_encode([
        'success' => true,
        'message' => 'Tugas berhasil dikumpulkan.',
        'submission_id' => $result['submission_id'],
        'version' => $result['version'],
        'task_status' => 'done'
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
