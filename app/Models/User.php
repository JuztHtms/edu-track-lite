<?php

namespace App\Models;

use MongoDB\Database;
use MongoDB\Collection;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

class User
{
    private Collection $collection;

    public function __construct(Database $database)
    {
        $this->collection = $database->selectCollection('users');
    }

    // Mencari pengguna berdasarkan email
    public function findByEmail(string $email): ?object
    {
        return $this->collection->findOne([
            'email' => strtolower(trim($email)),
            'is_active' => true
        ]);
    }

    // Mencari pengguna berdasarkan ID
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

    // Membuat pengguna baru
    public function create(array $data): string
    {
        $email = strtolower(trim($data['email']));

        if ($this->findByEmail($email)) {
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

        $result = $this->collection->insertOne($document);

        return (string) $result->getInsertedId();
    }
}
