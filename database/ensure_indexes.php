<?php

/**
 * CLI-only non-destructive index setup for EduTrack Hub.
 * Run manually once per environment: php database/ensure_indexes.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only.');
}

require_once dirname(__DIR__) . '/vendor/autoload.php';

$database = require dirname(__DIR__) . '/config/database.php';

echo "Active database: " . $database->getDatabaseName() . PHP_EOL;

$database->selectCollection('course_members')->createIndex(
    ['course_id' => 1, 'user_id' => 1],
    ['unique' => true, 'name' => 'uniq_course_member']
);

$database->selectCollection('course_members')->createIndex(
    ['user_id' => 1, 'status' => 1],
    ['name' => 'idx_course_members_user_status']
);

$database->selectCollection('courses')->createIndex(
    ['join_code' => 1],
    [
        'unique' => true,
        'name' => 'uniq_custom_course_join_code',
        'partialFilterExpression' => ['join_code' => ['$type' => 'string']]
    ]
);

$database->selectCollection('courses')->createIndex(
    ['course_type' => 1, 'is_active' => 1],
    ['name' => 'idx_courses_type_active']
);

echo "Indexes ensured without modifying or deleting existing documents." . PHP_EOL;
