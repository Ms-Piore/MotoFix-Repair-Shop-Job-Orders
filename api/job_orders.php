<?php
declare(strict_types=1);

require_once __DIR__ . '/_rules.php';

$user = require_auth();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;
$jobNumber = isset($_GET['job_order_number']) ? trim((string)$_GET['job_order_number']) : null;

switch ($method) {
    case 'GET':
        // Single job order lookup by ID or job_order_number
        if ($id || ($jobNumber !== null && $jobNumber !== '')) {
            $job = $id ? find_job_order($id) : find_job_order_by_number($jobNumber);
            if (!$job) {
                json_out(['error' => 'Job order not found'], 404);
            }
            rule_can_view_job_order($user, $job);

            // Attach installed parts for this job order
            $partsStmt = db()->prepare('
                SELECT jop.job_order_part_id, jop.part_id, p.part_name, jop.quantity_used,
                       jop.unit_price_at_time, jop.line_total
                FROM job_order_parts jop
                JOIN parts p ON p.part_id = jop.part_id
                WHERE jop.job_order_id = ?
                ORDER BY jop.job_order_part_id ASC
            ');
            $partsStmt->execute([(int)$job['job_order_id']]);
            $job['parts'] = $partsStmt->fetchAll();

            json_out($job);
        }

        // List job orders based on role
        if ($user['role'] === 'owner') {
            $stmt = db()->query('
                SELECT jo.*, c.full_name AS customer_name, m.full_name AS mechanic_name
                FROM job_orders jo
                JOIN users c ON c.user_id = jo.customer_id
                LEFT JOIN users m ON m.user_id = jo.mechanic_id
                ORDER BY jo.job_order_id DESC
            ');
            json_out($stmt->fetchAll());
        }

        if ($user['role'] === 'mechanic') {
            $stmt = db()->prepare('
                SELECT jo.*, c.full_name AS customer_name
                FROM job_orders jo
                JOIN users c ON c.user_id = jo.customer_id
                WHERE jo.mechanic_id = ?
                ORDER BY jo.job_order_id DESC
            ');
            $stmt->execute([(int)$user['user_id']]);
            json_out($stmt->fetchAll());
        }

        // Customer role: only their own job orders
        $stmt = db()->prepare('
            SELECT jo.*, m.full_name AS mechanic_name
            FROM job_orders jo
            LEFT JOIN users m ON m.user_id = jo.mechanic_id
            WHERE jo.customer_id = ?
            ORDER BY jo.job_order_id DESC
        ');
        $stmt->execute([(int)$user['user_id']]);
        json_out($stmt->fetchAll());

    case 'POST':
        // Rule: Only Owner can create job orders
        require_role(['owner']);
        $in = json_in();

        $customerId = (int)($in['customer_id'] ?? 0);
        $mechanicId = isset($in['mechanic_id']) && $in['mechanic_id'] !== '' ? (int)$in['mechanic_id'] : null;
        $plateNumber = trim((string)($in['plate_number'] ?? ''));
        $complaint = trim((string)($in['complaint'] ?? ''));
        $laborFee = round((float)($in['labor_fee'] ?? 0), 2);
        $statusStage = trim((string)($in['status_stage'] ?? 'pending'));

        if ($customerId <= 0 || $plateNumber === '' || $complaint === '') {
            json_out(['error' => 'customer_id, plate_number, and complaint are required'], 422);
        }
        if ($laborFee < 0) {
            json_out(['error' => 'labor_fee cannot be negative'], 422);
        }

        rule_assert_customer_exists($customerId);
        if ($mechanicId !== null) {
            rule_assert_mechanic_exists($mechanicId);
        }
        rule_assert_valid_stage($statusStage);

        $jobOrderNumber = generate_job_order_number();
        $completedAt = ($statusStage === 'completed') ? date('Y-m-d H:i:s') : null;

        $stmt = db()->prepare('
            INSERT INTO job_orders (
                job_order_number, customer_id, mechanic_id, plate_number,
                complaint, status_stage, labor_fee, parts_total, grand_total, completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0.00, ?, ?)
        ');
        $stmt->execute([
            $jobOrderNumber,
            $customerId,
            $mechanicId,
            $plateNumber,
            $complaint,
            $statusStage,
            $laborFee,
            $laborFee,
            $completedAt,
        ]);

        $newId = (int)db()->lastInsertId();
        json_out(find_job_order($newId), 201);

    case 'PUT':
        if (!$id) {
            json_out(['error' => 'Missing id'], 400);
        }

        $job = find_job_order($id);
        if (!$job) {
            json_out(['error' => 'Job order not found'], 404);
        }

        // Rule: Only Owner or assigned Mechanic can update
        rule_can_modify_job_order($user, $job);
        $in = json_in();

        $statusStage = isset($in['status_stage']) ? trim((string)$in['status_stage']) : $job['status_stage'];
        rule_assert_valid_stage($statusStage);

        // Determine completed_at timestamp
        $completedAt = $job['completed_at'];
        if ($statusStage === 'completed' && $job['status_stage'] !== 'completed') {
            $completedAt = date('Y-m-d H:i:s');
        }

        // Mechanic can ONLY update status_stage
        if ($user['role'] === 'mechanic') {
            if (isset($in['labor_fee']) || isset($in['mechanic_id']) || isset($in['customer_id'])) {
                json_out(['error' => 'Forbidden: mechanics can only update repair status_stage'], 403);
            }

            $stmt = db()->prepare('
                UPDATE job_orders
                SET status_stage = ?, completed_at = ?
                WHERE job_order_id = ?
            ');
            $stmt->execute([$statusStage, $completedAt, $id]);

            json_out(find_job_order($id));
        }

        // Owner can also update mechanic_id, labor_fee, plate_number, and complaint
        $mechanicId = array_key_exists('mechanic_id', $in)
            ? ($in['mechanic_id'] !== null && $in['mechanic_id'] !== '' ? (int)$in['mechanic_id'] : null)
            : ($job['mechanic_id'] !== null ? (int)$job['mechanic_id'] : null);

        if ($mechanicId !== null) {
            rule_assert_mechanic_exists($mechanicId);
        }

        $laborFee = isset($in['labor_fee']) ? round((float)$in['labor_fee'], 2) : (float)$job['labor_fee'];
        if ($laborFee < 0) {
            json_out(['error' => 'labor_fee cannot be negative'], 422);
        }

        $plateNumber = isset($in['plate_number']) ? trim((string)$in['plate_number']) : $job['plate_number'];
        $complaint = isset($in['complaint']) ? trim((string)$in['complaint']) : $job['complaint'];

        if ($plateNumber === '' || $complaint === '') {
            json_out(['error' => 'plate_number and complaint cannot be empty'], 422);
        }

        $stmt = db()->prepare('
            UPDATE job_orders
            SET mechanic_id = ?, plate_number = ?, complaint = ?,
                status_stage = ?, labor_fee = ?, completed_at = ?
            WHERE job_order_id = ?
        ');
        $stmt->execute([
            $mechanicId,
            $plateNumber,
            $complaint,
            $statusStage,
            $laborFee,
            $completedAt,
            $id,
        ]);

        recalculate_job_order_totals($id);
        json_out(find_job_order($id));

    default:
        json_out(['error' => 'Method not allowed'], 405);
}