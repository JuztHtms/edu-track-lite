<?php

namespace App\Controllers;

use App\Exceptions\HttpException;
use App\Models\Course;
use App\Models\CourseMember;
use App\Models\User;
use MongoDB\Database;

class CourseController
{
    private Course $courseModel;
    private CourseMember $memberModel;
    private User $userModel;

    public function __construct(Database $database)
    {
        $this->courseModel = new Course($database);
        $this->memberModel = new CourseMember($database);
        $this->userModel = new User($database);
    }

    public function index(?string $userId = null): array
    {
        $docs = $this->courseModel->findCatalogDocuments();
        if (empty($docs)) {
            return [];
        }

        $courseIds = [];
        foreach ($docs as $doc) {
            if (isset($doc->_id)) {
                $courseIds[] = $doc->_id;
            }
        }

        $counts = $this->memberModel->countActiveMembersByCourseIds($courseIds);
        $userMemberships = $userId !== null
            ? $this->memberModel->findActiveMembershipsByUser($userId)
            : [];

        $courses = [];
        foreach ($docs as $doc) {
            if (!isset($doc->_id)) {
                continue;
            }

            $courseId = (string) $doc->_id;
            $membership = $userMemberships[$courseId] ?? null;

            $courses[] = Course::formatCourse($doc, [
                'include_join_code' => false,
                'member_count' => $counts[$courseId] ?? 0,
                'is_enrolled' => $membership !== null,
                'membership_role' => $membership ? (string) ($membership->role ?? 'student') : null,
                'membership_status' => $membership ? (string) ($membership->status ?? 'active') : null,
                'joined_at' => $membership ? Course::formatDateTime($membership->joined_at ?? null) : null
            ]);
        }

        return $courses;
    }

    public function myCourses(string $userId): array
    {
        $memberships = $this->memberModel->findActiveMembershipsByUser($userId);
        if (empty($memberships)) {
            return [];
        }

        $courseIds = array_keys($memberships);
        $docs = $this->courseModel->findActiveByIds($courseIds);
        if (empty($docs)) {
            return [];
        }

        $activeCourseIds = [];
        foreach ($docs as $doc) {
            if (isset($doc->_id)) {
                $activeCourseIds[] = $doc->_id;
            }
        }

        $counts = $this->memberModel->countActiveMembersByCourseIds($activeCourseIds);
        $courses = [];

        foreach ($docs as $doc) {
            if (!isset($doc->_id)) {
                continue;
            }

            $courseId = (string) $doc->_id;
            $membership = $memberships[$courseId] ?? null;

            $courses[] = Course::formatCourse($doc, [
                'include_join_code' => true,
                'member_count' => $counts[$courseId] ?? 0,
                'is_enrolled' => true,
                'membership_role' => $membership ? (string) ($membership->role ?? 'student') : 'student',
                'membership_status' => $membership ? (string) ($membership->status ?? 'active') : 'active',
                'joined_at' => $membership ? Course::formatDateTime($membership->joined_at ?? null) : null
            ]);
        }

        return $courses;
    }

    public function enrollCatalogCourse(string $courseId, string $userId): array
    {
        $courseId = trim($courseId);
        if (!Course::isValidObjectId($courseId)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        $course = $this->courseModel->findActiveById($courseId);
        if ($course === null) {
            throw new HttpException('Mata kuliah tidak ditemukan atau sudah tidak aktif.', 404);
        }

        if (Course::resolveCourseType($course) !== 'catalog') {
            throw new HttpException(
                'Mata kuliah kustom tidak dapat diambil langsung. Gunakan kode undangan untuk bergabung.',
                403
            );
        }

        $membership = $this->memberModel->enroll($courseId, $userId, 'student', 'active');
        $memberCount = $this->memberModel->countActiveMembers($courseId);

        return Course::formatCourse($course, [
            'include_join_code' => false,
            'member_count' => $memberCount,
            'is_enrolled' => true,
            'membership_role' => $membership['role'],
            'membership_status' => $membership['status'],
            'joined_at' => $membership['joined_at']
        ]);
    }

    public function leaveCourse(string $courseId, string $userId): array
    {
        $courseId = trim($courseId);
        if (!Course::isValidObjectId($courseId)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        $membership = $this->memberModel->findActiveMembership($courseId, $userId);
        if ($membership === null) {
            throw new HttpException('Anda tidak terdaftar pada mata kuliah ini.', 404);
        }

        $course = $this->courseModel->findActiveById($courseId);
        $isCustom = $course !== null && Course::resolveCourseType($course) === 'custom';
        $role = (string) ($membership->role ?? 'student');

        if ($isCustom && $role === 'owner') {
            $otherMembers = $this->memberModel->countOtherActiveMembers($courseId, $userId);
            if ($otherMembers > 0) {
                throw new HttpException(
                    'Pemilik mata kuliah kustom tidak dapat keluar selama masih ada anggota aktif lainnya.',
                    409
                );
            }

            $this->memberModel->removeMembership($courseId, $userId);
            $this->courseModel->deactivateCustomCourse($courseId, false);

            return [
                'course_id' => $courseId,
                'deactivated' => true
            ];
        }

        $this->memberModel->removeMembership($courseId, $userId);

        return [
            'course_id' => $courseId,
            'deactivated' => false
        ];
    }

    public function createCustomCourse(array $data, string $userId): array
    {
        $courseCode = strtoupper(trim((string) ($data['course_code'] ?? '')));
        $courseName = trim((string) ($data['course_name'] ?? ''));
        $description = trim((string) ($data['description'] ?? ''));
        $lecturer = isset($data['lecturer']) ? trim((string) $data['lecturer']) : '';
        $semester = isset($data['semester']) ? trim((string) $data['semester']) : '';
        $academicYear = isset($data['academic_year']) ? trim((string) $data['academic_year']) : '';
        $credits = $data['credits'] ?? null;

        if ($courseCode === '' || strlen($courseCode) < 2 || strlen($courseCode) > 20) {
            throw new \InvalidArgumentException('Kode mata kuliah wajib diisi (2 sampai 20 karakter).');
        }

        if (!preg_match('/^[A-Z0-9][A-Z0-9\-\s_]{1,19}$/', $courseCode)) {
            throw new \InvalidArgumentException('Kode mata kuliah hanya boleh berisi huruf, angka, spasi, tanda hubung, atau garis bawah.');
        }

        if ($courseName === '' || strlen($courseName) < 3 || strlen($courseName) > 120) {
            throw new \InvalidArgumentException('Nama mata kuliah wajib diisi (3 sampai 120 karakter).');
        }

        if (strlen($description) > 1000) {
            throw new \InvalidArgumentException('Deskripsi mata kuliah maksimal 1000 karakter.');
        }

        if (strlen($lecturer) > 100) {
            throw new \InvalidArgumentException('Nama dosen maksimal 100 karakter.');
        }

        if (strlen($semester) > 50 || strlen($academicYear) > 20) {
            throw new \InvalidArgumentException('Informasi semester atau tahun ajaran terlalu panjang.');
        }

        $parsedCredits = null;
        if ($credits !== null && $credits !== '') {
            if (!is_numeric($credits) || (int) $credits < 1 || (int) $credits > 12) {
                throw new \InvalidArgumentException('SKS harus berupa angka antara 1 sampai 12.');
            }
            $parsedCredits = (int) $credits;
        }

        $courseDoc = $this->courseModel->createCustom([
            'course_code' => $courseCode,
            'course_name' => $courseName,
            'description' => $description,
            'lecturer' => $lecturer !== '' ? $lecturer : null,
            'semester' => $semester !== '' ? $semester : null,
            'academic_year' => $academicYear !== '' ? $academicYear : null,
            'credits' => $parsedCredits
        ], $userId);

        $courseId = (string) $courseDoc->_id;

        try {
            $membership = $this->memberModel->enroll($courseId, $userId, 'owner', 'active');
        } catch (\Throwable $e) {
            $this->courseModel->rollbackUnfinishedCreate($courseId);
            throw $e;
        }

        return Course::formatCourse($courseDoc, [
            'include_join_code' => true,
            'member_count' => 1,
            'is_enrolled' => true,
            'membership_role' => $membership['role'],
            'membership_status' => $membership['status'],
            'joined_at' => $membership['joined_at']
        ]);
    }

    public function joinByCode(string $rawJoinCode, string $userId): array
    {
        $normalizedCode = strtoupper((string) preg_replace('/[\s\-]+/', '', trim($rawJoinCode)));

        if ($normalizedCode === '' || !preg_match('/^[A-Z0-9]{6,24}$/', $normalizedCode)) {
            throw new \InvalidArgumentException('Format kode undangan tidak valid.');
        }

        $course = $this->courseModel->findActiveCustomByJoinCode($normalizedCode);
        if ($course === null) {
            throw new HttpException('Kode undangan tidak ditemukan atau mata kuliah sudah tidak aktif.', 404);
        }

        $courseId = (string) $course->_id;
        $membership = $this->memberModel->enroll($courseId, $userId, 'student', 'active');
        $memberCount = $this->memberModel->countActiveMembers($courseId);

        return Course::formatCourse($course, [
            'include_join_code' => true,
            'member_count' => $memberCount,
            'is_enrolled' => true,
            'membership_role' => $membership['role'],
            'membership_status' => $membership['status'],
            'joined_at' => $membership['joined_at']
        ]);
    }

    public function detail(string $courseId, string $userId): array
    {
        $courseId = trim($courseId);
        if (!Course::isValidObjectId($courseId)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        $course = $this->courseModel->findActiveById($courseId);
        if ($course === null) {
            throw new HttpException('Mata kuliah tidak ditemukan.', 404);
        }

        $courseType = Course::resolveCourseType($course);
        $membership = $this->memberModel->findActiveMembership($courseId, $userId);

        // Prevent non-members from probing private custom courses by guessing ObjectIds.
        if ($courseType === 'custom' && $membership === null) {
            throw new HttpException('Mata kuliah tidak ditemukan.', 404);
        }

        $memberCount = $this->memberModel->countActiveMembers($courseId);

        return Course::formatCourse($course, [
            'include_join_code' => $courseType === 'custom' && $membership !== null,
            'member_count' => $memberCount,
            'is_enrolled' => $membership !== null,
            'membership_role' => $membership ? (string) ($membership->role ?? 'student') : null,
            'membership_status' => $membership ? (string) ($membership->status ?? 'active') : null,
            'joined_at' => $membership ? Course::formatDateTime($membership->joined_at ?? null) : null
        ]);
    }

    public function members(string $courseId, string $userId): array
    {
        $courseId = trim($courseId);
        if (!Course::isValidObjectId($courseId)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        $course = $this->courseModel->findActiveById($courseId);
        if ($course === null) {
            throw new HttpException('Mata kuliah tidak ditemukan.', 404);
        }

        $courseType = Course::resolveCourseType($course);
        $currentMembership = $this->memberModel->findActiveMembership($courseId, $userId);

        if ($currentMembership === null) {
            if ($courseType === 'custom') {
                throw new HttpException('Mata kuliah tidak ditemukan.', 404);
            }
            throw new HttpException(
                'Anda harus mengikuti mata kuliah ini untuk melihat daftar anggotanya.',
                403
            );
        }

        $memberDocs = $this->memberModel->findActiveMembersByCourse($courseId);
        $memberUserIds = [];
        foreach ($memberDocs as $doc) {
            if (isset($doc->user_id)) {
                $memberUserIds[] = $doc->user_id;
            }
        }

        $usersById = $this->userModel->findManyByIds($memberUserIds);
        $members = [];

        foreach ($memberDocs as $doc) {
            if (!isset($doc->user_id)) {
                continue;
            }

            $memberUserId = (string) $doc->user_id;
            $profile = $usersById[$memberUserId] ?? null;

            $members[] = [
                'id' => (string) $doc->_id,
                'course_id' => $courseId,
                'user_id' => $memberUserId,
                'name' => $profile['name'] ?? 'Pengguna',
                'student_id' => $profile['student_id'] ?? null,
                'program_study' => $profile['program_study'] ?? null,
                'role' => (string) ($doc->role ?? 'student'),
                'status' => (string) ($doc->status ?? 'active'),
                'joined_at' => Course::formatDateTime($doc->joined_at ?? null),
                'is_current_user' => $memberUserId === $userId
            ];
        }

        usort($members, static function (array $a, array $b): int {
            $roleA = $a['role'] === 'owner' ? 0 : 1;
            $roleB = $b['role'] === 'owner' ? 0 : 1;
            if ($roleA !== $roleB) {
                return $roleA <=> $roleB;
            }
            return strcmp((string) ($a['joined_at'] ?? ''), (string) ($b['joined_at'] ?? ''));
        });

        return $members;
    }

    public function deleteCustomCourse(string $courseId, string $userId): array
    {
        $courseId = trim($courseId);
        if (!Course::isValidObjectId($courseId)) {
            throw new \InvalidArgumentException('ID mata kuliah tidak valid.');
        }

        $course = $this->courseModel->findActiveById($courseId);
        if ($course === null) {
            throw new HttpException('Mata kuliah tidak ditemukan.', 404);
        }

        $membership = $this->memberModel->findActiveMembership($courseId, $userId);
        if (Course::resolveCourseType($course) !== 'custom') {
            throw new HttpException('Mata kuliah katalog tidak dapat dihapus oleh mahasiswa.', 403);
        }

        if ($membership === null) {
            throw new HttpException('Mata kuliah tidak ditemukan.', 404);
        }

        if ((string) ($membership->role ?? 'student') !== 'owner') {
            throw new HttpException('Hanya pemilik mata kuliah yang dapat menghapus mata kuliah kustom.', 403);
        }

        $otherMembers = $this->memberModel->countOtherActiveMembers($courseId, $userId);
        if ($otherMembers > 0) {
            throw new HttpException(
                'Mata kuliah tidak dapat dihapus karena masih memiliki anggota aktif lainnya.',
                409
            );
        }

        $this->courseModel->deactivateCustomCourse($courseId, true);
        $this->memberModel->removeMembership($courseId, $userId);

        return ['course_id' => $courseId];
    }
}
