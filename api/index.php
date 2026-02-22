<?php
declare(strict_types=1);

// PHP gateway to the Node API server.
$nodeBase = 'http://127.0.0.1:3000/api';
$requestUri = $_SERVER['REQUEST_URI'] ?? '/api';
$scriptName = $_SERVER['SCRIPT_NAME'] ?? '/api/index.php';

$path = parse_url($requestUri, PHP_URL_PATH) ?: '/api';
$query = parse_url($requestUri, PHP_URL_QUERY);

// Normalize path for both /api and /depeckacademy/api deployments.
$apiPos = strpos($path, '/api');
$apiPath = $apiPos !== false ? substr($path, $apiPos + 4) : '';
$target = $nodeBase . $apiPath;
if (!empty($query)) {
    $target .= '?' . $query;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$body = file_get_contents('php://input') ?: '';
$contentType = $_SERVER['CONTENT_TYPE'] ?? 'application/json';

if (function_exists('curl_init')) {
    $ch = curl_init($target);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_HTTPHEADER, ["Content-Type: {$contentType}"]);
    curl_setopt($ch, CURLOPT_TIMEOUT, 15);

    if (!in_array($method, ['GET', 'HEAD'], true)) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }

    $responseBody = curl_exec($ch);
    $curlError = curl_error($ch);
    $statusCode = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
} else {
    $contextOptions = [
        'http' => [
            'method' => $method,
            'header' => "Content-Type: {$contentType}\r\n",
            'content' => in_array($method, ['GET', 'HEAD'], true) ? '' : $body,
            'timeout' => 15,
            'ignore_errors' => true,
        ],
    ];
    $context = stream_context_create($contextOptions);
    $responseBody = @file_get_contents($target, false, $context);
    $curlError = $responseBody === false ? 'stream request failed' : '';
    $statusCode = 200;
    if (!empty($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $statusCode = (int)$m[1];
    }
}

if ($responseBody === false) {
    http_response_code(502);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => 'API upstream unreachable',
        'details' => $curlError,
        'upstream' => $nodeBase
    ]);
    exit;
}

http_response_code($statusCode > 0 ? $statusCode : 200);
header('Content-Type: application/json');
echo $responseBody;
