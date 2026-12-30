<?php

namespace App\Models;

use MongoDB\Database;
use MongoDB\Collection;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Driver\Exception\BulkWriteException;

class User
{
    private Collection $collection;

    public function __construct(Database $database)
    {
        $this->collection = $database->selectCollection('users');
    }

    public function findByEmail(string $email): ?object
    {
        return $this->collection->findOne([
            'email' => strtolower(trim($email)),
            'is_active' => true
        ]);
    }

    public function findById(string $id): ?object
    {
        if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
            throw new \InvalidArgumentException('ID pengguna tidak valid.');
        }

        return $this->collection->findOne([
            '_id' => new ObjectId($id),
            'is_active' => true
        ]);
    }

    /**
     * Returns public student profile fields keyed by user ID string.
     *
     * @param array<int, string|ObjectId> $ids
     * @return array<string, array<string, mixed>>
     */
    public function findManyByIds(array $ids): array
    {
        $objectIds = [];

        foreach ($ids as $id) {
            if ($id instanceof ObjectId) {
                $objectIds[] = $id;
            } elseif (is_string($id) && preg_match('/^[a-f0-9]{24}$/i', $id)) {
                $objectIds[] = new ObjectId($id);
            }
        }

        if (empty($objectIds)) {
            return [];
        }

        $cursor = $this->collection->find(
            ['_id' => ['$in' => $objectIds]],
            [
                'projection' => [
                    'name' => 1,
                    'student_id' => 1,
                    'program_study' => 1,
                    'role' => 1,
                    'is_active' => 1
                ]
            ]
        );

        $users = [];
        foreach ($cursor as $doc) {
            if (!isset($doc->_id)) {
                continue;
            }

            $key = (string) $doc->_id;
            $users[$key] = [
                'id' => $key,
                'name' => (string) ($doc->name ?? 'Pengguna'),
                'student_id' => isset($doc->student_id) ? (string) $doc->student_id : null,
                'program_study' => isset($doc->program_study) ? (string) $doc->program_study : null,
                'role' => (string) ($doc->role ?? 'student')
            ];
        }

        return $users;
    }

    public function create(array $data): string
    {
        $email = strtolower(trim($data['email']));

        if ($this->collection->findOne(['email' => $email])) {
            throw new \InvalidArgumentException('Email sudah terdaftar.');
        }

        $now = new UTCDateTime();

        $document = [
            'name' => trim($data['name']),
            'email' => $email,
            'password_hash' => $data['password_hash'],
            'student_id' => trim($data['student_id']),
            'program_study' => trim($data['program_study']),
            'avatar' => null,
            'role' => 'student',
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now
        ];

        try {
            $result = $this->collection->insertOne($document);
        } catch (BulkWriteException $e) {
            if ($e->getCode() === 11000) {
                throw new \InvalidArgumentException('Email sudah terdaftar.');
            }
            throw $e;
        }

        return (string) $result->getInsertedId();
    }
}

