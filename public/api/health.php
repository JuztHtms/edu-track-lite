<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json');

try {
    $db = require dirname(__DIR__, 2) . '/config/database.php';

    $db->command(['ping' => 1]);

    echo json_encode([
        'status' => 'success',
        'message' => 'EduTrack API is running',
        'database' => $db->getDatabaseName()
    ], JSON_PRETTY_PRINT);

} catch (Throwable $e) {
    http_response_code(500);

    echo json_encode([
        'status' => 'error',
        'message' => 'Database connection failed'
    ]);
}