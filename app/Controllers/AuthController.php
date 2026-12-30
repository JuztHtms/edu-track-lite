<?php

namespace App\Controllers;

use App\Models\User;
use MongoDB\Database;

class AuthController
{
    private User $userModel;

    public function __construct(Database $database)
    {
        $this->userModel = new User($database);
    }

    // REGISTRASI
    public function register(array $data): string
    {
        $name = trim($data['name'] ?? '');
        $email = strtolower(trim($data['email'] ?? ''));
        $password = $data['password'] ?? '';
        $studentId = trim($data['student_id'] ?? '');
        $programStudy = trim($data['program_study'] ?? '');

        if (
            $name === '' ||
            $email === '' ||
            $password === '' ||
            $studentId === '' ||
            $programStudy === ''
        ) {
            throw new \InvalidArgumentException(
                'Semua field wajib diisi.'
            );
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new \InvalidArgumentException('Format email tidak valid.');
        }

        if (strlen($password) < 8 || strlen($password) > 72) {
            throw new \InvalidArgumentException(
                'Password harus terdiri dari 8 sampai 72 karakter.'
            );
        }

        if (strlen($name) > 100) {
            throw new \InvalidArgumentException('Nama maksimal 100 karakter.');
        }

        if (strlen($studentId) > 50 || strlen($programStudy) > 100) {
            throw new \InvalidArgumentException('Data pengguna terlalu panjang.');
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        return $this->userModel->create([
            'name' => $name,
            'email' => $email,
            'password_hash' => $passwordHash,
            'student_id' => $studentId,
            'program_study' => $programStudy
        ]);
    }

    // LOGIN
    public function login(array $data): array
    {
        $email = strtolower(trim($data['email'] ?? ''));
        $password = $data['password'] ?? '';

        if ($email === '' || $password === '') {
            throw new \InvalidArgumentException(
                'Email dan password wajib diisi.'
            );
        }

        $user = $this->userModel->findByEmail($email);

        if (
            !$user ||
            !isset($user->password_hash) ||
            !password_verify($password, $user->password_hash)
        ) {
            throw new \InvalidArgumentException(
                'Email atau password salah.'
            );
        }

        // Memulai session dengan konfigurasi cookie aman
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_set_cookie_params([
                'lifetime' => 0,
                'path' => '/',
                'secure' => !empty($_SERVER['HTTPS']) &&
                            $_SERVER['HTTPS'] !== 'off',
                'httponly' => true,
                'samesite' => 'Lax'
            ]);

            session_start();
        }

        session_regenerate_id(true);

        $_SESSION['user_id'] = (string) $user->_id;
        $_SESSION['user_role'] = $user->role ?? 'student';
        $_SESSION['user_name'] = $user->name;

        return [
            'id' => (string) $user->_id,
            'name' => $user->name,
            'email' => $user->email,
            'student_id' => $user->student_id,
            'program_study' => $user->program_study,
            'role' => $user->role ?? 'student'
        ];
    }
}