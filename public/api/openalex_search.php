<?php

require_once dirname(__DIR__, 2) . '/config/cors.php';

header('Content-Type: application/json; charset=utf-8');

require_once dirname(__DIR__, 2) . '/vendor/autoload.php';

use App\Exceptions\HttpException;
use App\Middleware\AuthMiddleware;
use App\Services\OpenAlexService;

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

    AuthMiddleware::requireLogin();

    $query = is_string($_GET['q'] ?? null) ? $_GET['q'] : '';
    $page = isset($_GET['page']) && is_numeric($_GET['page']) ? (int) $_GET['page'] : 1;
    $perPage = isset($_GET['per_page']) && is_numeric($_GET['per_page']) ? (int) $_GET['per_page'] : 10;
    $fromYear = null;
    if (isset($_GET['from_year']) && $_GET['from_year'] !== '') {
        if (!is_numeric($_GET['from_year'])) {
            throw new InvalidArgumentException('Parameter from_year harus berupa angka tahun.');
        }
        $fromYear = (int) $_GET['from_year'];
    }

    $service = new OpenAlexService();
    $result = $service->searchWorks($query, $page, $perPage, $fromYear);

    echo json_encode([
        'success' => true,
        'query' => $result['query'],
        'page' => $result['page'],
        'per_page' => $result['per_page'],
        'total' => $result['total'],
        'count' => count($result['results']),
        'data' => $result['results']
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
