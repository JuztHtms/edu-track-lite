<?php

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->load();

$uri = $_ENV['MONGODB_URI'];
$dbName = $_ENV['MONGODB_DATABASE'];

$client = new MongoDB\Client($uri);

return $client->selectDatabase($dbName);