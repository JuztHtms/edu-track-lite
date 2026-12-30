<?php

namespace App\Models;

use MongoDB\Database;
use MongoDB\Collection;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

class Submission
{
    private Collection $collection;
    private Collection $tasks;

    public function __construct(Database $database)
    {
        $this->collection = $database->selectCollection('submissions');
        $this->tasks = $database->selectCollection('tasks');
    }

    // Mengumpulkan jawaban dan membuat versi baru
    public function createForTask(
        string $taskId,
        string $userId,
        string $answerText,
        array $file
    ): array {
        if (
            !preg_match('/^[a-f0-9]{24}$/i', $taskId) ||
            !preg_match('/^[a-f0-9]{24}$/i', $userId)
        ) {
            throw new \InvalidArgumentException('ID tidak valid.');
        }

        $taskObjectId = new ObjectId($taskId);
        $userObjectId = new ObjectId($userId);

        // Pastikan tugas pribadi memang milik pengguna
        $task = $this->tasks->findOne([
            '_id' => $taskObjectId,
            'owner_id' => $userObjectId,
            'task_type' => 'individual',
            'is_deleted' => ['$ne' => true]
        ]);

        if (!$task) {
            throw new \InvalidArgumentException(
                'Tugas tidak ditemukan.'
            );
        }

        // Cari versi pengumpulan terakhir
        $latest = $this->collection->findOne(
            [
                'task_id' => $taskObjectId,
                'submitted_by' => $userObjectId
            ],
            [
                'sort' => ['version' => -1]
            ]
        );

        $version = $latest
            ? ((int) ($latest->version ?? 0)) + 1
            : 1;

        $now = new UTCDateTime();

        // Pengumpulan aktif sebelumnya menjadi superseded
        $this->collection->updateMany(
            [
                'task_id' => $taskObjectId,
                'submitted_by' => $userObjectId,
                'status' => 'active'
            ],
            [
                '$set' => [
                    'status' => 'superseded',
                    'updated_at' => $now
                ]
            ]
        );

        // Simpan pengumpulan baru
        $document = [
            'task_id' => $taskObjectId,
            'submitted_by' => $userObjectId,
            'answer_text' => $answerText,
            'files' => [$file],
            'version' => $version,
            'status' => 'active',
            'submitted_at' => $now,
            'deleted_at' => null,
            'created_at' => $now,
            'updated_at' => $now
        ];

        $result = $this->collection->insertOne($document);

        // Tandai tugas selesai dikumpulkan
        $this->tasks->updateOne(
            [
                '_id' => $taskObjectId,
                'owner_id' => $userObjectId
            ],
            [
                '$set' => [
                    'status' => 'done',
                    'updated_at' => $now
                ]
            ]
        );

        return [
            'submission_id' => (string) $result->getInsertedId(),
            'version' => $version
        ];
    }

    // Mengambil riwayat pengumpulan milik pengguna
    public function findHistoryForUser(
        string $taskId,
        string $userId
    ): array {
        if (
            !preg_match('/^[a-f0-9]{24}$/i', $taskId) ||
            !preg_match('/^[a-f0-9]{24}$/i', $userId)
        ) {
            throw new \InvalidArgumentException('ID tidak valid.');
        }

        return $this->collection->find(
            [
                'task_id' => new ObjectId($taskId),
                'submitted_by' => new ObjectId($userId)
            ],
            [
                'sort' => ['version' => -1]
            ]
        )->toArray();
    }

    // Mencari file hasil pengumpulan milik pengguna
    public function findFileForUser(
        string $submissionId,
        string $userId,
        string $fileId
    ): ?object {
        if (
            !preg_match('/^[a-f0-9]{24}$/i', $submissionId) ||
            !preg_match('/^[a-f0-9]{24}$/i', $userId)
        ) {
            throw new \InvalidArgumentException('ID tidak valid.');
        }

        $submission = $this->collection->findOne([
            '_id' => new ObjectId($submissionId),
            'submitted_by' => new ObjectId($userId)
        ]);

        if (!$submission) {
            return null;
        }

        foreach ($submission->files ?? [] as $file) {
            if (($file->file_id ?? '') === $fileId) {
                return $file;
            }
        }

        return null;
    }
}
