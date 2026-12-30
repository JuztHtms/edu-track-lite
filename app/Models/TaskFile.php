<?php

namespace App\Models;

use MongoDB\Database;
use MongoDB\Collection;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

class TaskFile
{
    private Collection $collection;
    private Task $taskModel;

    public function __construct(Database $database)
    {
        $this->collection = $database->selectCollection('tasks');
        $this->taskModel = new Task($database);
    }

    // Menambahkan file soal atau materi ke tugas pribadi
    public function addForUser(
        string $taskId,
        string $userId,
        array $file
    ): bool {
        $task = $this->taskModel->findByIdForUser($taskId, $userId);

        if (!$task || $task->task_type !== 'individual') {
            return false;
        }

        $result = $this->collection->updateOne(
            [
                '_id' => new ObjectId($taskId),
                'owner_id' => new ObjectId($userId),
                'task_type' => 'individual',
                'is_deleted' => ['$ne' => true]
            ],
            [
                '$push' => [
                    'attachments' => $file
                ],
                '$set' => [
                    'updated_at' => new UTCDateTime()
                ]
            ]
        );

        return $result->getMatchedCount() > 0;
    }

    // Mengambil file tugas milik pengguna
    public function findForUser(
        string $taskId,
        string $userId,
        string $fileId
    ): ?object {
        $task = $this->taskModel->findByIdForUser($taskId, $userId);

        if (!$task || $task->task_type !== 'individual') {
            return null;
        }

        foreach ($task->attachments ?? [] as $attachment) {
            if (($attachment->file_id ?? '') === $fileId) {
                return $attachment;
            }
        }

        return null;
    }
}
