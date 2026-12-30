<?php

namespace App\Models;

use MongoDB\Database;
use MongoDB\Collection;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use DateTimeImmutable;
use DateTimeZone;

class Task
{
    private Collection $collection;
    private Database $database;

    public function __construct(Database $database)
    {
        $this->database = $database;
        $this->collection = $database->selectCollection('tasks');
    }

    public function findAll(): array
    {
        return $this->collection->find([
            'is_deleted' => ['$ne' => true]
        ])->toArray();
    }

    public function findById(string $id): ?object
    {
        if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
            throw new \InvalidArgumentException('Invalid task ID.');
        }

        return $this->collection->findOne([
            '_id' => new ObjectId($id),
            'is_deleted' => ['$ne' => true]
        ]);
    }

    public function create(array $data): string
    {
        $objectId = fn($id) =>
            !empty($id) ? new ObjectId($id) : null;

        $deadline = !empty($data['deadline'])
            ? new UTCDateTime(
                new DateTimeImmutable(
                    $data['deadline'],
                    new DateTimeZone('Asia/Jakarta')
                )
            )
            : null;

        $now = new UTCDateTime();

        $document = [
            'task_type' => $data['task_type'],
            'title' => $data['title'],
            'description' => $data['description'] ?? '',

            'owner_id' => $objectId($data['owner_id'] ?? null),
            'course_id' => $objectId($data['course_id']),
            'project_id' => $objectId($data['project_id'] ?? null),
            'parent_task_id' => $objectId($data['parent_task_id'] ?? null),

            'created_by' => $objectId($data['created_by']),
            'assigned_to' => $objectId($data['assigned_to'] ?? null),

            'status' => 'todo',
            'priority' => $data['priority'] ?? 'medium',

            'deadline' => $deadline,
            'attachments' => [],

            'is_deleted' => false,
            'deleted_at' => null,

            'created_at' => $now,
            'updated_at' => $now
        ];

        $result = $this->collection->insertOne($document);

        return (string) $result->getInsertedId();
    }
    public function update(string $id, array $data, string $userId): bool
{
    if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
    }

    if (!$this->canManage($id, $userId)) {
        return false;
    }

    $updates = [];

    if (array_key_exists('title', $data)) {
        $updates['title'] = $data['title'];
    }

    if (array_key_exists('description', $data)) {
        $updates['description'] = $data['description'];
    }

    if (array_key_exists('priority', $data)) {
        $updates['priority'] = $data['priority'];
    }

    if (array_key_exists('deadline', $data)) {
        if (empty($data['deadline'])) {
            $updates['deadline'] = null;
        } else {
            $date = new DateTimeImmutable(
                $data['deadline'],
                new DateTimeZone('Asia/Jakarta')
            );

            $updates['deadline'] = new UTCDateTime($date);
        }
    }

    if (empty($updates)) {
        throw new \InvalidArgumentException('Tidak ada data yang diperbarui.');
    }

    $updates['updated_at'] = new UTCDateTime();

    $result = $this->collection->updateOne(
        [
            '_id' => new ObjectId($id),
            'is_deleted' => ['$ne' => true]
        ],
        ['$set' => $updates]
    );

    return $result->getMatchedCount() > 0;
}
public function softDelete(string $id, string $userId): bool
{
    if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
    }

    if (!$this->canManage($id, $userId)) {
        return false;
    }

    $now = new UTCDateTime();

    $result = $this->collection->updateOne(
        [
            '_id' => new ObjectId($id),
            'is_deleted' => ['$ne' => true]
        ],
        [
            '$set' => [
                'is_deleted' => true,
                'deleted_at' => $now,
                'updated_at' => $now
            ]
        ]
    );

    return $result->getMatchedCount() > 0;
}
public function findAllForUser(string $userId): array
{
    if (!preg_match('/^[a-f0-9]{24}$/i', $userId)) {
        throw new \InvalidArgumentException('ID pengguna tidak valid.');
    }

    $userObjectId = new ObjectId($userId);

    // Cari proyek yang diikuti pengguna
    $memberships = $this->database
        ->selectCollection('project_members')
        ->find([
            'user_id' => $userObjectId,
            'status' => 'active'
        ]);

    $projectIds = [];

    foreach ($memberships as $membership) {
        if (isset($membership->project_id)) {
            $projectIds[] = $membership->project_id;
        }
    }

    // Ambil tugas individual milik pengguna
    // dan tugas kelompok dari proyek yang diikuti
    return $this->collection->find([
        'is_deleted' => ['$ne' => true],
        '$or' => [
            [
                'task_type' => 'individual',
                'owner_id' => $userObjectId
            ],
            [
                'task_type' => [
                    '$in' => ['group_main', 'group_subtask']
                ],
                'project_id' => ['$in' => $projectIds]
            ]
        ]
    ])->toArray();
}

public function findByIdForUser(string $id, string $userId): ?object
{
    if (
        !preg_match('/^[a-f0-9]{24}$/i', $id) ||
        !preg_match('/^[a-f0-9]{24}$/i', $userId)
    ) {
        throw new \InvalidArgumentException('ID tidak valid.');
    }

    $task = $this->collection->findOne([
        '_id' => new ObjectId($id),
        'is_deleted' => ['$ne' => true]
    ]);

    if (!$task) {
        return null;
    }

    // Tugas individu hanya untuk pemiliknya
    if ($task->task_type === 'individual') {
        if (
            !isset($task->owner_id) ||
            (string) $task->owner_id !== $userId
        ) {
            return null;
        }

        return $task;
    }

    // Tugas kelompok hanya untuk anggota aktif
    if (
        in_array(
            $task->task_type,
            ['group_main', 'group_subtask'],
            true
        ) &&
        isset($task->project_id)
    ) {
        $membership = $this->database
            ->selectCollection('project_members')
            ->findOne([
                'project_id' => $task->project_id,
                'user_id' => new ObjectId($userId),
                'status' => 'active'
            ]);

        return $membership ? $task : null;
    }

    return null;
}
private function canManage(string $id, string $userId): bool
{
    if (
        !preg_match('/^[a-f0-9]{24}$/i', $id) ||
        !preg_match('/^[a-f0-9]{24}$/i', $userId)
    ) {
        return false;
    }

    $task = $this->collection->findOne([
        '_id' => new ObjectId($id),
        'is_deleted' => ['$ne' => true]
    ]);

    if (!$task) {
        return false;
    }

    $userObjectId = new ObjectId($userId);

    // Tugas individu hanya boleh dikelola pemiliknya
    if ($task->task_type === 'individual') {
        return isset($task->owner_id) &&
            (string) $task->owner_id === $userId;
    }

    // Tugas kelompok hanya boleh dikelola ketua aktif
    if (in_array(
        $task->task_type,
        ['group_main', 'group_subtask'],
        true
    )) {
        $leader = $this->database
            ->selectCollection('project_members')
            ->findOne([
                'project_id' => $task->project_id,
                'user_id' => $userObjectId,
                'role' => 'leader',
                'status' => 'active'
            ]);

        return $leader !== null;
    }

    return false;
}
}