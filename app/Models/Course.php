<?php

namespace App\Models;

use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Collection;
use MongoDB\Database;
use MongoDB\Driver\Exception\BulkWriteException;

class Course
{
    private const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    private const JOIN_CODE_LENGTH = 8;

    private Collection $collection;

    public function __construct(Database $database)
    {
        $this->collection = $database->selectCollection('courses');
    }

    public static function isValidObjectId(string $id): bool
    {
        return (bool) preg_match('/^[a-f0-9]{24}$/i', $id);
    }

    public static function resolveCourseType(object $doc): string
    {
        $type = isset($doc->course_type) ? strtolower(trim((string) $doc->course_type)) : '';
        return $type === 'custom' ? 'custom' : 'catalog';
    }

    public static function formatDateTime(mixed $value): ?string
    {
        if ($value instanceof UTCDateTime) {
            return $value->toDateTime()->format(DATE_ATOM);
        }
        return null;
    }

    /**
     * Serializes a course document into a consistent API payload.
     * Custom join codes are only exposed when $options['include_join_code'] is true.
     *
     * @param array<string, mixed> $options
     * @return array<string, mixed>
     */
    public static function formatCourse(object $doc, array $options = []): array
    {
        $courseType = self::resolveCourseType($doc);
        $includeJoinCode = (bool) ($options['include_join_code'] ?? false);

        $payload = [
            'id' => (string) $doc->_id,
            'course_code' => (string) ($doc->course_code ?? ''),
            'course_name' => (string) ($doc->course_name ?? ''),
            'course_type' => $courseType,
            'description' => (string) ($doc->description ?? ''),
            'is_active' => !isset($doc->is_active) || (bool) $doc->is_active,
            'created_by' => isset($doc->created_by) ? (string) $doc->created_by : null,
            'lecturer' => isset($doc->lecturer) && $doc->lecturer !== '' ? (string) $doc->lecturer : null,
            'semester' => isset($doc->semester) && $doc->semester !== '' ? (string) $doc->semester : null,
            'academic_year' => isset($doc->academic_year) && $doc->academic_year !== '' ? (string) $doc->academic_year : null,
            'credits' => isset($doc->credits) && $doc->credits !== null ? (int) $doc->credits : null,
            'member_count' => (int) ($options['member_count'] ?? 0),
            'is_enrolled' => (bool) ($options['is_enrolled'] ?? false),
            'membership_role' => $options['membership_role'] ?? null,
            'membership_status' => $options['membership_status'] ?? null,
            'joined_at' => $options['joined_at'] ?? null,
            'created_at' => self::formatDateTime($doc->created_at ?? null),
            'updated_at' => self::formatDateTime($doc->updated_at ?? null)
        ];

        if ($includeJoinCode && $courseType === 'custom' && isset($doc->join_code)) {
            $payload['join_code'] = (string) $doc->join_code;
        }

        return $payload;
    }

    /**
     * Backward-compatible catalog listing.
     *
     * @return array<int, array<string, mixed>>
     */
    public function findAll(): array
    {
        $docs = $this->findCatalogDocuments();
        $courses = [];

        foreach ($docs as $doc) {
            if (!isset($doc->_id)) {
                continue;
            }
            $courses[] = self::formatCourse($doc);
        }

        return $courses;
    }

    /**
     * Returns active catalog courses (including legacy docs without course_type).
     *
     * @return array<int, object>
     */
    public function findCatalogDocuments(): array
    {
        return $this->collection->find(
            [
                'is_deleted' => ['$ne' => true],
                'is_active' => ['$ne' => false],
                '$or' => [
                    ['course_type' => 'catalog'],
                    ['course_type' => ['$exists' => false]]
                ]
            ],
            [
                'sort' => [
                    'course_code' => 1,
                    'course_name' => 1
                ]
            ]
        )->toArray();
    }

    public function findActiveById(string $id): ?object
    {
        if (!self::isValidObjectId($id)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        return $this->collection->findOne([
            '_id' => new ObjectId($id),
            'is_deleted' => ['$ne' => true],
            'is_active' => ['$ne' => false]
        ]);
    }

    /**
     * @param array<int, string|ObjectId> $ids
     * @return array<int, object>
     */
    public function findActiveByIds(array $ids): array
    {
        $objectIds = [];
        foreach ($ids as $id) {
            if ($id instanceof ObjectId) {
                $objectIds[] = $id;
            } elseif (is_string($id) && self::isValidObjectId($id)) {
                $objectIds[] = new ObjectId($id);
            }
        }

        if (empty($objectIds)) {
            return [];
        }

        return $this->collection->find(
            [
                '_id' => ['$in' => $objectIds],
                'is_deleted' => ['$ne' => true],
                'is_active' => ['$ne' => false]
            ],
            [
                'sort' => [
                    'course_code' => 1,
                    'course_name' => 1
                ]
            ]
        )->toArray();
    }

    public function findActiveCustomByJoinCode(string $joinCode): ?object
    {
        return $this->collection->findOne([
            'course_type' => 'custom',
            'join_code' => $joinCode,
            'is_deleted' => ['$ne' => true],
            'is_active' => ['$ne' => false]
        ]);
    }

    public function createCustom(array $data, string $createdByUserId): object
    {
        if (!self::isValidObjectId($createdByUserId)) {
            throw new \InvalidArgumentException('ID pengguna tidak valid.');
        }

        $now = new UTCDateTime();
        $maxAttempts = 6;

        for ($attempt = 0; $attempt < $maxAttempts; $attempt++) {
            $joinCode = $this->generateUniqueJoinCode();

            $document = [
                'course_code' => $data['course_code'],
                'course_name' => $data['course_name'],
                'course_type' => 'custom',
                'created_by' => new ObjectId($createdByUserId),
                'description' => $data['description'] ?? '',
                'join_code' => $joinCode,
                'is_active' => true,
                'is_deleted' => false,
                'lecturer' => $data['lecturer'] ?? null,
                'semester' => $data['semester'] ?? null,
                'academic_year' => $data['academic_year'] ?? null,
                'credits' => $data['credits'] ?? null,
                'created_at' => $now,
                'updated_at' => $now
            ];

            try {
                $result = $this->collection->insertOne($document);
                $insertedId = $result->getInsertedId();

                return (object) array_merge(['_id' => $insertedId], $document);
            } catch (BulkWriteException $e) {
                if ($e->getCode() === 11000 && $attempt < $maxAttempts - 1) {
                    continue;
                }
                throw $e;
            }
        }

        throw new \RuntimeException('Gagal membuat kode undangan unik untuk mata kuliah.');
    }

    public function deactivateCustomCourse(string $id, bool $markDeleted = false): bool
    {
        if (!self::isValidObjectId($id)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        $updates = [
            'is_active' => false,
            'updated_at' => new UTCDateTime()
        ];

        if ($markDeleted) {
            $updates['is_deleted'] = true;
            $updates['deleted_at'] = $updates['updated_at'];
        }

        $result = $this->collection->updateOne(
            [
                '_id' => new ObjectId($id),
                'course_type' => 'custom',
                'is_deleted' => ['$ne' => true]
            ],
            ['$set' => $updates]
        );

        return $result->getMatchedCount() > 0;
    }

    // Compensation rollback only for partially-created custom courses when owner membership fails.
    public function rollbackUnfinishedCreate(string $id): void
    {
        if (!self::isValidObjectId($id)) {
            return;
        }

        $this->collection->deleteOne(['_id' => new ObjectId($id)]);
    }

    private function generateUniqueJoinCode(): string
    {
        $alphabet = self::JOIN_CODE_ALPHABET;
        $alphabetLen = strlen($alphabet);

        for ($i = 0; $i < 10; $i++) {
            $bytes = random_bytes(self::JOIN_CODE_LENGTH);
            $code = '';
            for ($pos = 0; $pos < self::JOIN_CODE_LENGTH; $pos++) {
                $code .= $alphabet[ord($bytes[$pos]) % $alphabetLen];
            }

            if ($this->collection->findOne(['join_code' => $code]) === null) {
                return $code;
            }
        }

        throw new \RuntimeException('Gagal menghasilkan kode undangan unik.');
    }
}
