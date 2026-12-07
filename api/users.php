<?php
declare(strict_types=1);

require_once __DIR__ . '/_rules.php';

require_role(['owner']);
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

switch ($method) {
    case 'GET':
        $roleFilter = isset($_GET['role']) ? trim((string)$_GET['role']) : null;

        if ($id) {
            $u = find_user($id);
            if (!$u) {
                json_out(['error' => 'User not found'], 404);
            }
            unset($u['password_hash']);
            json_out($u);
        }

        if ($roleFilter !== null && $roleFilter !== '') {
            if (!in_array($roleFilter, VALID_ROLES, true)) {
                json_out(['error' => 'Invalid role filter'], 422);
            }
            $stmt = db()->prepare('
                SELECT user_id, full_name, email, phone_number, role, is_active, created_at
                FROM users
                WHERE role = ?
                ORDER BY full_name ASC
            ');
            $stmt->execute([$roleFilter]);
            json_out($stmt->fetchAll());
        }

        $stmt = db()->query('
            SELECT user_id, full_name, email, phone_number, role, is_active, created_at
            FROM users
            ORDER BY user_id ASC
        ');
        json_out($stmt->fetchAll());

    case 'POST':
        $in = json_in();
        $fullName = trim((string)($in['full_name'] ?? ''));
        $email = trim((string)($in['email'] ?? ''));
        $phoneNumber = trim((string)($in['phone_number'] ?? ''));
        $password = (string)($in['password'] ?? '');
        $role = trim((string)($in['role'] ?? 'customer'));

        if ($fullName === '' || $email === '' || $phoneNumber === '' || $password === '') {
            json_out(['error' => 'full_name, email, phone_number, and password are required'], 422);
        }
        if (!in_array($role, VALID_ROLES, true)) {
            json_out(['error' => 'Invalid role', 'allowed' => VALID_ROLES], 422);
        }

        // Check duplicate email
        $dupStmt = db()->prepare('SELECT user_id FROM users WHERE email = ?');
        $dupStmt->execute([$email]);
        if ($dupStmt->fetch()) {
            json_out(['error' => 'Email already registered'], 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = db()->prepare('
            INSERT INTO users (full_name, email, phone_number, password_hash, role, is_active)
            VALUES (?, ?, ?, ?, ?, 1)
        ');
        $stmt->execute([$fullName, $email, $phoneNumber, $hash, $role]);

        $newId = (int)db()->lastInsertId();
        $created = find_user($newId);
        unset($created['password_hash']);
        json_out($created, 201);

    case 'PUT':
        if (!$id) {
            json_out(['error' => 'Missing id'], 400);
        }

        $existing = find_user($id);
        if (!$existing) {
            json_out(['error' => 'User not found'], 404);
        }

        $in = json_in();
        $fullName = isset($in['full_name']) ? trim((string)$in['full_name']) : $existing['full_name'];
        $phoneNumber = isset($in['phone_number']) ? trim((string)$in['phone_number']) : $existing['phone_number'];
        $role = isset($in['role']) ? trim((string)$in['role']) : $existing['role'];
        $isActive = isset($in['is_active']) ? (int)(bool)$in['is_active'] : (int)$existing['is_active'];

        if (!in_array($role, VALID_ROLES, true)) {
            json_out(['error' => 'Invalid role'], 422);
        }

        $stmt = db()->prepare('
            UPDATE users
            SET full_name = ?, phone_number = ?, role = ?, is_active = ?
            WHERE user_id = ?
        ');
        $stmt->execute([$fullName, $phoneNumber, $role, $isActive, $id]);

        $updated = find_user($id);
        unset($updated['password_hash']);
        json_out($updated);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}