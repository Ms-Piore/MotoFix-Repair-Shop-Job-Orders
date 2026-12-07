<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

function find_job_order(int $jobOrderId): ?array {
    $stmt = db()->prepare('SELECT * FROM job_orders WHERE job_order_id = ?');
    $stmt->execute([$jobOrderId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function find_job_order_by_number(string $jobOrderNumber): ?array {
    $stmt = db()->prepare('SELECT * FROM job_orders WHERE job_order_number = ?');
    $stmt->execute([$jobOrderNumber]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function find_part(int $partId): ?array {
    $stmt = db()->prepare('SELECT * FROM parts WHERE part_id = ?');
    $stmt->execute([$partId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function find_user(int $userId): ?array {
    $stmt = db()->prepare('
        SELECT user_id, full_name, email, phone_number, password_hash, role, is_active, created_at
        FROM users
        WHERE user_id = ?
    ');
    $stmt->execute([$userId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function generate_job_order_number(): string {
    $year = date('Y');
    $stmt = db()->prepare('SELECT COUNT(*) AS total FROM job_orders WHERE YEAR(created_at) = ?');
    $stmt->execute([$year]);
    $count = (int)($stmt->fetch()['total'] ?? 0) + 1;

    do {
        $candidate = sprintf('JO-%s-%03d', $year, $count);
        $exists = find_job_order_by_number($candidate);
        $count++;
    } while ($exists !== null);

    return $candidate;
}

function recalculate_job_order_totals(int $jobOrderId): array {
    $pdo = db();

    $sumStmt = $pdo->prepare('
        SELECT COALESCE(SUM(line_total), 0) AS parts_total
        FROM job_order_parts
        WHERE job_order_id = ?
    ');
    $sumStmt->execute([$jobOrderId]);
    $partsTotal = round((float)($sumStmt->fetch()['parts_total'] ?? 0), 2);

    $jobStmt = $pdo->prepare('SELECT labor_fee FROM job_orders WHERE job_order_id = ?');
    $jobStmt->execute([$jobOrderId]);
    $job = $jobStmt->fetch();
    $laborFee = round((float)($job['labor_fee'] ?? 0), 2);

    $grandTotal = round($laborFee + $partsTotal, 2);

    $updStmt = $pdo->prepare('
        UPDATE job_orders
        SET parts_total = ?, grand_total = ?
        WHERE job_order_id = ?
    ');
    $updStmt->execute([$partsTotal, $grandTotal, $jobOrderId]);

    return [
        'labor_fee'   => $laborFee,
        'parts_total' => $partsTotal,
        'grand_total' => $grandTotal,
    ];
}