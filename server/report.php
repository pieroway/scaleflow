<?php
declare(strict_types=1);
const MAX_REPORT_BYTES = 8 * 1024 * 1024;
$storage = __DIR__ . DIRECTORY_SEPARATOR . 'reports';
header('Content-Type: application/json; charset=utf-8');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = ['https://pieroway.github.io', 'http://127.0.0.1:8000', 'http://localhost:8000'];
if (in_array($origin, $allowedOrigins, true)) header('Access-Control-Allow-Origin: ' . $origin);
header('Vary: Origin');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['error' => 'POST required']); exit; }
if (!empty($_POST['website'])) { http_response_code(400); echo json_encode(['error' => 'Invalid report']); exit; }
if (!isset($_FILES['report']) || $_FILES['report']['error'] !== UPLOAD_ERR_OK) { http_response_code(400); echo json_encode(['error' => 'Report ZIP is required']); exit; }
$file = $_FILES['report'];
if ($file['size'] < 1 || $file['size'] > MAX_REPORT_BYTES || strtolower(pathinfo($file['name'], PATHINFO_EXTENSION)) !== 'zip') {
    http_response_code(413); echo json_encode(['error' => 'Report ZIP is invalid']); exit;
}
if (!is_dir($storage) && !mkdir($storage, 0700, true)) { http_response_code(500); echo json_encode(['error' => 'Storage unavailable']); exit; }
$id = gmdate('Ymd-His') . '-' . bin2hex(random_bytes(5));
$target = $storage . DIRECTORY_SEPARATOR . $id . '.zip';
if (!move_uploaded_file($file['tmp_name'], $target)) { http_response_code(500); echo json_encode(['error' => 'Could not store report']); exit; }
file_put_contents($storage . DIRECTORY_SEPARATOR . $id . '.json', json_encode([
    'id' => $id, 'receivedAt' => gmdate('c'), 'version' => $_POST['version'] ?? '',
    'userAgent' => substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 300),
], JSON_PRETTY_PRINT), LOCK_EX);
http_response_code(201);
echo json_encode(['ok' => true, 'id' => $id]);
