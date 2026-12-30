<?php

namespace App\Controllers;

use App\Exceptions\HttpException;
use App\Models\Course;
use App\Models\CourseMember;
use App\Models\Task;
use MongoDB\Database;

class TaskController
{
    private Task $taskModel;
    private Course $courseModel;
    private CourseMember $courseMemberModel;

    public function __construct(Database $database)
    {
        $this->taskModel = new Task($database);
        $this->courseModel = new Course($database);
        $this->courseMemberModel = new CourseMember($database);
    }

    public function index(string $userId): array
    {
        return $this->taskModel->findAllForUser($userId);
    }

    public function show(string $id, string $userId): ?object
{
    return $this->taskModel->findByIdForUser($id, $userId);
}

    public function store(array $data): string
    {
        // Validasi jenis tugas
        $taskType = $data['task_type'] ?? '';

        $allowedTypes = [
            'individual',
            'group_main',
            'group_subtask'
        ];

        if (!in_array($taskType, $allowedTypes, true)) {
            throw new \InvalidArgumentException('Jenis tugas tidak valid.');
        }

        // Validasi judul
        $title = trim($data['title'] ?? '');

        if ($title === '' || strlen($title) > 150) {
            throw new \InvalidArgumentException(
                'Judul wajib diisi dan maksimal 150 karakter.'
            );
        }

        // Validasi ID MongoDB
        $requiredIds = ['course_id', 'created_by'];

        if ($taskType === 'individual') {
            $requiredIds[] = 'owner_id';
        }

        if (in_array($taskType, ['group_main', 'group_subtask'], true)) {
            $requiredIds[] = 'project_id';
        }

        if ($taskType === 'group_subtask') {
            $requiredIds[] = 'parent_task_id';
            $requiredIds[] = 'assigned_to';
        }

        $optionalIds = [
            'owner_id',
            'project_id',
            'parent_task_id',
            'assigned_to'
        ];

        foreach ($requiredIds as $field) {
            if (
                empty($data[$field]) ||
                !preg_match('/^[a-f0-9]{24}$/i', $data[$field])
            ) {
                throw new \InvalidArgumentException(
                    "ID {$field} wajib diisi dengan format yang valid."
                );
            }
        }

        foreach ($optionalIds as $field) {
            if (
                !empty($data[$field]) &&
                !preg_match('/^[a-f0-9]{24}$/i', $data[$field])
            ) {
                throw new \InvalidArgumentException(
                    "Format ID {$field} tidak valid."
                );
            }
        }

        // Validasi prioritas
        $priority = $data['priority'] ?? 'medium';

        if (!in_array($priority, ['low', 'medium', 'high'], true)) {
            throw new \InvalidArgumentException('Prioritas tidak valid.');
        }

        // Validasi deadline
        $deadline = $data['deadline'] ?? null;

        if (!empty($deadline)) {
            try {
                new \DateTimeImmutable($deadline);
            } catch (\Exception $e) {
                throw new \InvalidArgumentException('Format deadline tidak valid.');
            }
        } else {
            $deadline = null;
        }

        // Enforce active enrollment in an active course before allowing task creation.
        $course = $this->courseModel->findActiveById($data['course_id']);
        $isMember = $course !== null
            && $this->courseMemberModel->isActiveMember($data['course_id'], $data['created_by']);

        if (!$isMember) {
            throw new HttpException(
                'Anda harus mengikuti mata kuliah ini terlebih dahulu sebelum membuat tugas.',
                403
            );
        }

        // Data yang boleh disimpan
        $validatedData = [
            'task_type' => $taskType,
            'title' => $title,
            'description' => trim($data['description'] ?? ''),
            'course_id' => $data['course_id'],
            'created_by' => $data['created_by'],
            'owner_id' => $taskType === 'individual' ? ($data['owner_id'] ?? null) : null,
            'project_id' => $data['project_id'] ?? null,
            'parent_task_id' => $data['parent_task_id'] ?? null,
            'assigned_to' => $data['assigned_to'] ?? null,
            'priority' => $priority,
            'deadline' => $deadline
        ];

        return $this->taskModel->create($validatedData);
    }
public function update(string $id, array $data, string $userId): bool
{
    if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
    }

    $validated = [];

    // Validasi judul
    if (array_key_exists('title', $data)) {
        if (!is_string($data['title'])) {
            throw new \InvalidArgumentException('Judul harus berupa teks.');
        }

        $title = trim($data['title']);

        if ($title === '' || strlen($title) > 150) {
            throw new \InvalidArgumentException(
                'Judul wajib diisi dan maksimal 150 karakter.'
            );
        }

        $validated['title'] = $title;
    }

    // Validasi deskripsi
    if (array_key_exists('description', $data)) {
        if (!is_string($data['description'])) {
            throw new \InvalidArgumentException('Deskripsi harus berupa teks.');
        }

        $validated['description'] = trim($data['description']);
    }

    // Validasi prioritas
    if (array_key_exists('priority', $data)) {
        if (!in_array($data['priority'], ['low', 'medium', 'high'], true)) {
            throw new \InvalidArgumentException('Prioritas tidak valid.');
        }

        $validated['priority'] = $data['priority'];
    }

    // Validasi deadline
    if (array_key_exists('deadline', $data)) {
        if (empty($data['deadline'])) {
            $validated['deadline'] = null;
        } else {
            if (!is_string($data['deadline'])) {
                throw new \InvalidArgumentException('Deadline tidak valid.');
            }

            try {
                new \DateTimeImmutable($data['deadline']);
            } catch (\Exception $e) {
                throw new \InvalidArgumentException('Format deadline tidak valid.');
            }

            $validated['deadline'] = $data['deadline'];
        }
    }

    if (empty($validated)) {
        throw new \InvalidArgumentException('Tidak ada data yang diperbarui.');
    }

    return $this->taskModel->update($id, $validated, $userId);
}
public function delete(string $id, string $userId): bool
{
    if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
        throw new \InvalidArgumentException('ID tugas tidak valid.');
    }

    return $this->taskModel->softDelete($id, $userId);
}
}