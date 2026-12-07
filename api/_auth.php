<?php
declare(strict_types=1);

require_once __DIR__ . '/_db.php';

function start_api_session(): void {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
}

function current_user(): ?array {
    start_api_session();

    $userId = null;
    if (!empty($_SESSION['user_id'])) {
        $userId = (int)$_SESSION['user_id'];
    } elseif (!empty($_SERVER['HTTP_X_USER_ID'])) {
        $userId = (int)$_SERVER['HTTP_X_USER_ID'];
    }

    if (!$userId) {
        return null;
    }

    $user = find_user($userId);
    if (!$user || (int)$user['is_active'] !== 1) {
        return null;
    }

    unset($user['password_hash']);
    return $user;
}

function require_auth(): array {
    $user = current_user();
    if (!$user) {
        json_out(['error' => 'Authentication required'], 401);
    }
    return $user;
}

function require_role(array $allowedRoles): array {
    $user = require_auth();
    if (!in_array($user['role'], $allowedRoles, true)) {
        json_out(['error' => 'Forbidden: insufficient role permissions'], 403);
    }
    return $user;
}