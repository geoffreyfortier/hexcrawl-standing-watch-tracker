<?php
header('Content-Type: application/json');

// Set CAMPAIGN_EDIT_TOKEN as an environment variable or replace the fallback string below
define('CAMPAIGN_EDIT_TOKEN', getenv('CAMPAIGN_EDIT_TOKEN') ?: 'CHANGE_ME_TO_A_STRONG_TOKEN');

$dataDir  = __DIR__ . '/data';
$tokenDir = __DIR__ . '/img/tokens';
$dataFile = $dataDir . '/campaign.json';

if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0755, true);
}
if (!is_dir($tokenDir)) {
    @mkdir($tokenDir, 0755, true);
}

$action = $_GET['action'] ?? ($_SERVER['REQUEST_METHOD'] === 'POST' ? 'save' : 'load');

function getProvidedToken(): string {
    $headers = function_exists('getallheaders') ? array_change_key_case(getallheaders(), CASE_LOWER) : [];
    if (!empty($headers['x-campaign-token'])) {
        return trim((string)$headers['x-campaign-token']);
    }
    if (!empty($_SERVER['HTTP_X_CAMPAIGN_TOKEN'])) {
        return trim((string)$_SERVER['HTTP_X_CAMPAIGN_TOKEN']);
    }
    if (!empty($_POST['token'])) {
        return trim((string)$_POST['token']);
    }
    return '';
}

function requireValidToken(): void {
    if (CAMPAIGN_EDIT_TOKEN === 'CHANGE_ME_TO_A_STRONG_TOKEN' || CAMPAIGN_EDIT_TOKEN === '') {
        http_response_code(503);
        echo json_encode(['error' => 'Edit token not configured on server']);
        exit;
    }
    $provided = getProvidedToken();
    if ($provided === '' || !hash_equals(CAMPAIGN_EDIT_TOKEN, $provided)) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized: invalid or missing edit token']);
        exit;
    }
}

// 1. Load Campaign State (Public read)
if ($action === 'load') {
    if (!file_exists($dataFile)) {
        echo json_encode([
            'partyPoolRations' => 20,
            'activeDate' => date('Y-m-d'),
            'roster' => null,
            'days' => new stdClass()
        ]);
        exit;
    }
    $content = @file_get_contents($dataFile);
    if ($content === false) {
        http_response_code(500);
        echo json_encode(['error' => 'Unable to read campaign data file']);
        exit;
    }
    echo $content;
    exit;
}

// 2. Upload Character Portrait Token (Protected)
if ($action === 'upload' && isset($_FILES['portrait'])) {
    requireValidToken();

    if (!is_dir($tokenDir)) {
        http_response_code(500);
        echo json_encode(['error' => 'Token directory does not exist and could not be created']);
        exit;
    }

    $file = $_FILES['portrait'];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['error' => 'Upload error']);
        exit;
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime  = $finfo->file($file['tmp_name']);
    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
        'image/gif'  => 'gif'
    ];

    if (!isset($allowed[$mime])) {
        http_response_code(400);
        echo json_encode(['error' => 'Unsupported image type']);
        exit;
    }

    $filename = 'token_' . bin2hex(random_bytes(6)) . '.' . $allowed[$mime];
    $destPath = $tokenDir . '/' . $filename;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to save image']);
        exit;
    }

    echo json_encode(['path' => 'img/tokens/' . $filename]);
    exit;
}

// 3. Atomic JSON Save (Protected)
if ($action === 'save' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    requireValidToken();

    if (!is_dir($dataDir)) {
        http_response_code(500);
        echo json_encode(['error' => 'Data directory does not exist and could not be created']);
        exit;
    }

    $raw = file_get_contents('php://input');
    $decoded = json_decode($raw, true);

    if ($decoded === null) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid JSON payload']);
        exit;
    }

    $tmpFile = $dataFile . '.tmp';
    if (@file_put_contents($tmpFile, json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)) === false) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to write temp file']);
        exit;
    }

    if (!@rename($tmpFile, $dataFile)) {
        @unlink($tmpFile);
        http_response_code(500);
        echo json_encode(['error' => 'Failed to move campaign data file into place']);
        exit;
    }

    echo json_encode(['status' => 'ok']);
    exit;
}

http_response_code(400);
echo json_encode(['error' => 'Invalid request']);
