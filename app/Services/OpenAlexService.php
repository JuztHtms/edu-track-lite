<?php

namespace App\Services;

use App\Exceptions\HttpException;

class OpenAlexService
{
    private const BASE_URL = 'https://api.openalex.org/works';
    private const TIMEOUT_SECONDS = 12;

    private string $apiKey;
    private string $mailto;

    public function __construct(?string $apiKey = null, ?string $mailto = null)
    {
        $this->apiKey = $apiKey !== null ? trim($apiKey) : $this->readEnv('OPENALEX_API_KEY');
        $this->mailto = $mailto !== null ? trim($mailto) : $this->readEnv('OPENALEX_MAILTO');
    }

    /**
     * Searches OpenAlex academic works and returns normalized publication records.
     *
     * @return array{query: string, page: int, per_page: int, total: int, results: array<int, array<string, mixed>>}
     */
    public function searchWorks(
        string $rawQuery,
        int $page = 1,
        int $perPage = 10,
        ?int $fromYear = null
    ): array {
        $query = trim((string) preg_replace('/[\x00-\x1F\x7F]+/', ' ', $rawQuery));
        $query = trim((string) preg_replace('/\s+/', ' ', $query));

        if ($query === '' || mb_strlen($query) < 2) {
            throw new \InvalidArgumentException('Kata kunci pencarian minimal 2 karakter.');
        }

        if (mb_strlen($query) > 200) {
            throw new \InvalidArgumentException('Kata kunci pencarian maksimal 200 karakter.');
        }

        $page = max(1, min($page, 100));
        $perPage = max(1, min($perPage, 25));

        $params = [
            'search' => $query,
            'page' => $page,
            'per-page' => $perPage
        ];

        if ($fromYear !== null) {
            $currentYear = (int) date('Y') + 1;
            if ($fromYear < 1900 || $fromYear > $currentYear) {
                throw new \InvalidArgumentException("Tahun mulai harus antara 1900 dan {$currentYear}.");
            }
            $params['filter'] = "from_publication_date:{$fromYear}-01-01";
        }

        if ($this->apiKey !== '') {
            $params['api_key'] = $this->apiKey;
        }

        if ($this->mailto !== '' && filter_var($this->mailto, FILTER_VALIDATE_EMAIL)) {
            $params['mailto'] = $this->mailto;
        }

        $url = self::BASE_URL . '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
        $payload = $this->httpGetJson($url);

        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
        $rawResults = is_array($payload['results'] ?? null) ? $payload['results'] : [];

        $normalized = [];
        foreach ($rawResults as $item) {
            if (!is_array($item)) {
                continue;
            }
            $normalized[] = $this->normalizeWork($item);
        }

        return [
            'query' => $query,
            'page' => $page,
            'per_page' => $perPage,
            'total' => (int) ($meta['count'] ?? count($normalized)),
            'results' => $normalized
        ];
    }

    /**
     * @param array<string, mixed> $item
     * @return array<string, mixed>
     */
    private function normalizeWork(array $item): array
    {
        $authors = [];
        if (is_array($item['authorships'] ?? null)) {
            foreach ($item['authorships'] as $authorship) {
                $name = trim((string) ($authorship['author']['display_name'] ?? ''));
                if ($name !== '') {
                    $authors[] = $name;
                }
                if (count($authors) >= 6) {
                    break;
                }
            }
        }

        $sourceName = trim((string) ($item['primary_location']['source']['display_name'] ?? ''));
        $landingUrl = trim((string) ($item['primary_location']['landing_page_url'] ?? ''));
        $oaUrl = trim((string) ($item['open_access']['oa_url'] ?? ''));
        $doi = trim((string) ($item['doi'] ?? ''));
        $openAlexId = trim((string) ($item['id'] ?? ''));

        $abstract = $this->reconstructAbstract($item['abstract_inverted_index'] ?? null);

        return [
            'id' => $openAlexId,
            'title' => trim((string) ($item['display_name'] ?? $item['title'] ?? 'Tanpa Judul')),
            'authors' => $authors,
            'publication_year' => isset($item['publication_year']) ? (int) $item['publication_year'] : null,
            'source' => $sourceName !== '' ? $sourceName : null,
            'type' => isset($item['type']) ? (string) $item['type'] : null,
            'doi' => $doi !== '' ? $doi : null,
            'url' => $landingUrl !== '' ? $landingUrl : ($doi !== '' ? $doi : $openAlexId),
            'open_access_url' => $oaUrl !== '' ? $oaUrl : null,
            'is_open_access' => (bool) ($item['open_access']['is_oa'] ?? false),
            'cited_by_count' => (int) ($item['cited_by_count'] ?? 0),
            'abstract' => $abstract
        ];
    }

    /**
     * Reconstructs a readable snippet from OpenAlex's inverted abstract index.
     */
    private function reconstructAbstract(mixed $invertedIndex): ?string
    {
        if (!is_array($invertedIndex) || empty($invertedIndex)) {
            return null;
        }

        $positions = [];
        foreach ($invertedIndex as $word => $indices) {
            if (!is_string($word) || !is_array($indices)) {
                continue;
            }
            foreach ($indices as $pos) {
                if (is_int($pos) && $pos >= 0 && $pos < 120) {
                    $positions[$pos] = $word;
                }
            }
        }

        if (empty($positions)) {
            return null;
        }

        ksort($positions);
        $text = trim(implode(' ', $positions));
        if (mb_strlen($text) > 360) {
            return rtrim(mb_substr($text, 0, 357)) . '...';
        }

        return $text !== '' ? $text : null;
    }

    /**
     * @return array<string, mixed>
     */
    private function httpGetJson(string $url): array
    {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 3,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
                CURLOPT_HTTPHEADER => [
                    'Accept: application/json',
                    'User-Agent: EduTrackHub/1.0'
                ]
            ]);

            $body = curl_exec($ch);
            $statusCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $curlErr = curl_error($ch);
            curl_close($ch);

            if ($body === false) {
                error_log('OpenAlex request error: ' . $curlErr);
                throw new HttpException(
                    'Gagal menghubungi layanan OpenAlex. Periksa koneksi jaringan server.',
                    502
                );
            }
        } else {
            $context = stream_context_create([
                'http' => [
                    'method' => 'GET',
                    'timeout' => self::TIMEOUT_SECONDS,
                    'ignore_errors' => true,
                    'header' => "Accept: application/json\r\nUser-Agent: EduTrackHub/1.0\r\n"
                ]
            ]);

            $body = @file_get_contents($url, false, $context);
            $statusCode = 0;
            if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
                $statusCode = (int) $m[1];
            }

            if ($body === false) {
                throw new HttpException(
                    'Gagal menghubungi layanan OpenAlex. Periksa koneksi jaringan server.',
                    502
                );
            }
        }

        if ($statusCode === 429) {
            throw new HttpException(
                'Batas permintaan OpenAlex sementara tercapai. Coba lagi beberapa saat.',
                429
            );
        }

        if ($statusCode === 401 || $statusCode === 403) {
            error_log("OpenAlex rejected credentials (HTTP {$statusCode}).");
            throw new HttpException(
                'Konfigurasi kredensial OpenAlex pada server tidak valid.',
                502
            );
        }

        if ($statusCode < 200 || $statusCode >= 300) {
            error_log("OpenAlex upstream error: HTTP {$statusCode}");
            throw new HttpException(
                'Layanan OpenAlex sedang mengalami gangguan. Silakan coba lagi nanti.',
                502
            );
        }

        $decoded = json_decode($body, true);
        if (!is_array($decoded)) {
            throw new HttpException('Respons dari OpenAlex tidak valid.', 502);
        }

        return $decoded;
    }

    private function readEnv(string $key): string
    {
        $processValue = getenv($key);
        if ($processValue !== false && trim((string) $processValue) !== '') {
            return trim((string) $processValue);
        }

        if (isset($_ENV[$key]) && trim((string) $_ENV[$key]) !== '') {
            return trim((string) $_ENV[$key]);
        }

        return '';
    }
}
