<?php

namespace App\Models;

use App\Exceptions\HttpException;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Collection;
use MongoDB\Database;
use MongoDB\Driver\Exception\BulkWriteException;

class CourseMember
{
    private Collection $collection;

    public function __construct(Database $database)
    {
        $this->collection = $database->selectCollection('course_members');
    }

    public static function isValidObjectId(string $id): bool
    {
        return (bool) preg_match('/^[a-f0-9]{24}$/i', $id);
    }

    public function findMembership(string $courseId, string $userId): ?object
    {
        if (!self::isValidObjectId($courseId) || !self::isValidObjectId($userId)) {
            throw new \InvalidArgumentException('ID mata kuliah atau pengguna tidak valid.');
        }

        return $this->collection->findOne([
            'course_id' => new ObjectId($courseId),
            'user_id' => new ObjectId($userId)
        ]);
    }

    public function findActiveMembership(string $courseId, string $userId): ?object
    {
        if (!self::isValidObjectId($courseId) || !self::isValidObjectId($userId)) {
            throw new \InvalidArgumentException('ID mata kuliah atau pengguna tidak valid.');
        }

        return $this->collection->findOne([
            'course_id' => new ObjectId($courseId),
            'user_id' => new ObjectId($userId),
            'status' => 'active'
        ]);
    }

    public function isActiveMember(string $courseId, string $userId): bool
    {
        if (!self::isValidObjectId($courseId) || !self::isValidObjectId($userId)) {
            return false;
        }

        return $this->findActiveMembership($courseId, $userId) !== null;
    }

    /**
     * Returns active memberships for a user, indexed by course_id string.
     *
     * @return array<string, object>
     */
    public function findActiveMembershipsByUser(string $userId): array
    {
        if (!self::isValidObjectId($userId)) {
            throw new \InvalidArgumentException('ID pengguna tidak valid.');
        }

        $cursor = $this->collection->find(
            [
                'user_id' => new ObjectId($userId),
                'status' => 'active'
            ],
            [
                'sort' => ['joined_at' => -1]
            ]
        );

        $memberships = [];
        foreach ($cursor as $doc) {
            if (!isset($doc->course_id)) {
                continue;
            }
            $memberships[(string) $doc->course_id] = $doc;
        }

        return $memberships;
    }

    /**
     * @return array<int, object>
     */
    public function findActiveMembersByCourse(string $courseId): array
    {
        if (!self::isValidObjectId($courseId)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        return $this->collection->find(
            [
                'course_id' => new ObjectId($courseId),
                'status' => 'active'
            ],
            [
                'sort' => ['joined_at' => 1]
            ]
        )->toArray();
    }

    public function countActiveMembers(string $courseId): int
    {
        if (!self::isValidObjectId($courseId)) {
            return 0;
        }

        return (int) $this->collection->countDocuments([
            'course_id' => new ObjectId($courseId),
            'status' => 'active'
        ]);
    }

    public function countOtherActiveMembers(string $courseId, string $excludeUserId): int
    {
        if (!self::isValidObjectId($courseId) || !self::isValidObjectId($excludeUserId)) {
            return 0;
        }

        return (int) $this->collection->countDocuments([
            'course_id' => new ObjectId($courseId),
            'status' => 'active',
            'user_id' => ['$ne' => new ObjectId($excludeUserId)]
        ]);
    }

    /**
     * Aggregates active member counts per course ID string.
     *
     * @param array<int, string|ObjectId> $courseIds
     * @return array<string, int>
     */
    public function countActiveMembersByCourseIds(array $courseIds): array
    {
        $objectIds = [];
        foreach ($courseIds as $id) {
            if ($id instanceof ObjectId) {
                $objectIds[] = $id;
            } elseif (is_string($id) && self::isValidObjectId($id)) {
                $objectIds[] = new ObjectId($id);
            }
        }

        if (empty($objectIds)) {
            return [];
        }

        $cursor = $this->collection->aggregate([
            [
                '$match' => [
                    'course_id' => ['$in' => $objectIds],
                    'status' => 'active'
                ]
            ],
            [
                '$group' => [
                    '_id' => '$course_id',
                    'count' => ['$sum' => 1]
                ]
            ]
        ]);

        $counts = [];
        foreach ($cursor as $row) {
            if (isset($row->_id)) {
                $counts[(string) $row->_id] = (int) ($row->count ?? 0);
            }
        }

        return $counts;
    }

    public function enroll(
        string $courseId,
        string $userId,
        string $role = 'student',
        string $status = 'active'
    ): array {
        if (!self::isValidObjectId($courseId) || !self::isValidObjectId($userId)) {
            throw new \InvalidArgumentException('ID mata kuliah atau pengguna tidak valid.');
        }

        if (!in_array($role, ['owner', 'student'], true)) {
            throw new \InvalidArgumentException('Role keanggotaan tidak valid.');
        }

        if (!in_array($status, ['active', 'pending'], true)) {
            throw new \InvalidArgumentException('Status keanggotaan tidak valid.');
        }

        $existing = $this->findMembership($courseId, $userId);
        if ($existing !== null) {
            $existingStatus = (string) ($existing->status ?? 'active');
            $message = $existingStatus === 'pending'
                ? 'Permintaan bergabung Anda pada mata kuliah ini masih menunggu persetujuan.'
                : 'Anda sudah terdaftar pada mata kuliah ini.';
            throw new HttpException($message, 409);
        }

        $now = new UTCDateTime();
        $document = [
            'course_id' => new ObjectId($courseId),
            'user_id' => new ObjectId($userId),
            'role' => $role,
            'status' => $status,
            'joined_at' => $now
        ];

        try {
            $result = $this->collection->insertOne($document);
        } catch (BulkWriteException $e) {
            if ($e->getCode() === 11000) {
                throw new HttpException('Anda sudah terdaftar pada mata kuliah ini.', 409, $e);
            }
            throw $e;
        }

        return [
            'id' => (string) $result->getInsertedId(),
            'course_id' => $courseId,
            'user_id' => $userId,
            'role' => $role,
            'status' => $status,
            'joined_at' => $now->toDateTime()->format(DATE_ATOM)
        ];
    }

    public function removeMembership(string $courseId, string $userId): bool
    {
        if (!self::isValidObjectId($courseId) || !self::isValidObjectId($userId)) {
            throw new \InvalidArgumentException('ID mata kuliah atau pengguna tidak valid.');
        }

        $result = $this->collection->deleteOne([
            'course_id' => new ObjectId($courseId),
            'user_id' => new ObjectId($userId)
        ]);

        return $result->getDeletedCount() > 0;
    }
}
