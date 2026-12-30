<?php

namespace App\Services;

use MongoDB\BSON\UTCDateTime;

class UploadService
{
    private const MAX_SIZE = 10 * 1024 * 1024;

    private const ALLOWED_MIMES = [
        'pdf'  => ['application/pdf'],
        'doc'  => ['application/msword', 'application/x-ole-storage'],
        'docx' => [
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/zip',
            'application/x-zip'
        ],
        'xls'  => ['application/vnd.ms-excel', 'application/x-ole-storage'],
        'xlsx' => [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/zip',
            'application/x-zip'
        ],
        'ppt'  => ['application/vnd.ms-powerpoint', 'application/x-ole-storage'],
        'pptx' => [
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/zip',
            'application/x-zip'
        ],
        'txt'  => ['text/plain'],
        'jpg'  => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png'  => ['image/png']
    ];

    public static function saveUploadedFile(
        array $upload,
        string $category,
        string $userId,
        string $taskId
    ): array {
        if (!in_array($category, ['task_files', 'submissions'], true)) {
            throw new \InvalidArgumentException('Kategori file tidak valid.');
        }

        if (!isset($upload['error']) || $upload['error'] !== UPLOAD_ERR_OK) {
            throw new \InvalidArgumentException('File gagal diunggah.');
        }

        if (
            empty($upload['tmp_name']) ||
            !is_uploaded_file($upload['tmp_name'])
        ) {
            throw new \InvalidArgumentException('File upload tidak valid.');
        }

        if (
            empty($upload['size']) ||
            $upload['size'] > self::MAX_SIZE
        ) {
            throw new \InvalidArgumentException(
                'Ukuran file maksimal 10 MB.'
            );
        }

        $originalName = basename(
            str_replace('\\', '/', (string) $upload['name'])
        );

        $originalName = preg_replace(
            '/[\x00-\x1F\x7F]/u',
            '',
            $originalName
        ) ?? '';

        $originalName = trim($originalName);

        if ($originalName === '') {
            throw new \InvalidArgumentException('Nama file tidak valid.');
        }

        $extension = strtolower(
            pathinfo($originalName, PATHINFO_EXTENSION)
        );

        if (!isset(self::ALLOWED_MIMES[$extension])) {
            throw new \InvalidArgumentException(
                'Format file tidak didukung.'
            );
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mimeType = strtolower(
            $finfo->file($upload['tmp_name']) ?: ''
        );

        if (!in_array(
            $mimeType,
            self::ALLOWED_MIMES[$extension],
            true
        )) {
            throw new \InvalidArgumentException(
                'Tipe file tidak sesuai dengan ekstensinya.'
            );
        }

        $root = dirname(__DIR__, 2);

        $relativeDirectory =
            'storage/uploads/' .
            $category . '/' .
            $userId . '/' .
            $taskId;

        $absoluteDirectory = $root . DIRECTORY_SEPARATOR .
            str_replace('/', DIRECTORY_SEPARATOR, $relativeDirectory);

        if (
            !is_dir($absoluteDirectory) &&
            !mkdir($absoluteDirectory, 0750, true) &&
            !is_dir($absoluteDirectory)
        ) {
            throw new \RuntimeException('Folder penyimpanan gagal dibuat.');
        }

        $storedName = bin2hex(random_bytes(16)) . '.' . $extension;

        $absolutePath = $absoluteDirectory . DIRECTORY_SEPARATOR . $storedName;

        if (!move_uploaded_file($upload['tmp_name'], $absolutePath)) {
            throw new \RuntimeException('File gagal disimpan.');
        }

        return [
            'file_id' => bin2hex(random_bytes(12)),
            'original_name' => $originalName,
            'stored_name' => $storedName,
            'relative_path' => $relativeDirectory . '/' . $storedName,
            'mime_type' => $mimeType,
            'size' => filesize($absolutePath),
            'uploaded_at' => new UTCDateTime()
        ];
    }

    private static function resolvePath(string $relativePath): ?string
    {
        $relativePath = str_replace('\\', '/', $relativePath);

        if (
            !str_starts_with($relativePath, 'storage/uploads/') ||
            str_contains($relativePath, '..')
        ) {
            return null;
        }

        $root = dirname(__DIR__, 2);

        $storageRoot = realpath($root . '/storage/uploads');

        $absolutePath = realpath(
            $root . '/' . str_replace('/', DIRECTORY_SEPARATOR, $relativePath)
        );

        if (!$storageRoot || !$absolutePath) {
            return null;
        }

        $prefix = rtrim($storageRoot, DIRECTORY_SEPARATOR) .
            DIRECTORY_SEPARATOR;

        if (
            strtolower(substr($absolutePath, 0, strlen($prefix))) !==
            strtolower($prefix)
        ) {
            return null;
        }

        return $absolutePath;
    }

    public static function removeStoredFile(string $relativePath): void
    {
        $path = self::resolvePath($relativePath);

        if ($path && is_file($path)) {
            unlink($path);
        }
    }

    public static function streamDownload(object $file): void
    {
        $path = self::resolvePath(
            (string) ($file->relative_path ?? '')
        );

        if (!$path || !is_file($path)) {
            throw new \RuntimeException('File tidak ditemukan.');
        }

        $name = str_replace(
            ["\r", "\n", '"'],
            '',
            (string) ($file->original_name ?? 'download')
        );

        $mime = (string) ($file->mime_type ?? 'application/octet-stream');

        if (!preg_match('/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i', $mime)) {
            $mime = 'application/octet-stream';
        }

        header('Content-Type: ' . $mime);
        header(
            'Content-Disposition: attachment; filename="download"; filename*=UTF-8\'\'' .
            rawurlencode($name)
        );
        header('Content-Length: ' . filesize($path));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');

        readfile($path);
        exit;
    }
}
