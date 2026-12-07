<?php
declare(strict_types=1);

require_once __DIR__ . '/_rules.php';

start_api_session();
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $user = require_auth();
        json_out(['user' => $user]);

    case 'POST':
        $in = json_in();
        $email = trim((string)($in['email'] ?? ''));
        $password = (string)($in['password'] ?? '');

        if ($email === '' || $password === '') {
            json_out(['error' => 'Email and password are required'], 422);
        }

        $stmt = db()->prepare('
            SELECT user_id, full_name, email, phone_number, password_hash, role, is_active, created_at
            FROM users
            WHERE email = ?
            LIMIT 1
        ');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            json_out(['error' => 'Invalid email or password'], 401);
        }

        if ((int)$user['is_active'] !== 1) {
            json_out(['error' => 'Account is deactivated'], 403);
        }

        $_SESSION['user_id'] = (int)$user['user_id'];
        unset($user['password_hash']);

        json_out([
            'message' => 'Login successful',
            'user'    => $user,
        ]);

    case 'DELETE':
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        json_out(['ok' => true, 'message' => 'Logged out']);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}