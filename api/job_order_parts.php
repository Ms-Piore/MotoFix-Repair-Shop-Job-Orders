<?php
declare(strict_types=1);

require_once __DIR__ . '/_rules.php';

$user = require_auth();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

switch ($method) {
    case 'GET':
        $jobOrderId = isset($_GET['job_order_id']) ? (int)$_GET['job_order_id'] : 0;
        if ($jobOrderId <= 0) {
            json_out(['error' => 'Missing job_order_id'], 400);
        }

        $job = find_job_order($jobOrderId);
        if (!$job) {
            json_out(['error' => 'Job order not found'], 404);
        }

        rule_can_view_job_order($user, $job);

        $stmt = db()->prepare('
            SELECT jop.job_order_part_id, jop.job_order_id, jop.part_id, p.part_name,
                   jop.quantity_used, jop.unit_price_at_time, jop.line_total
            FROM job_order_parts jop
            JOIN parts p ON p.part_id = jop.part_id
            WHERE jop.job_order_id = ?
            ORDER BY jop.job_order_part_id ASC
        ');
        $stmt->execute([$jobOrderId]);
        json_out($stmt->fetchAll());

    case 'POST':
        $in = json_in();
        $jobOrderId = (int)($in['job_order_id'] ?? 0);
        $partId = (int)($in['part_id'] ?? 0);
        $quantityUsed = (int)($in['quantity_used'] ?? 0);

        if ($jobOrderId <= 0 || $partId <= 0) {
            json_out(['error' => 'job_order_id and part_id are required'], 422);
        }

        $job = find_job_order($jobOrderId);
        if (!$job) {
            json_out(['error' => 'Job order not found'], 404);
        }

        // Rule checks: ownership, job not completed/released, and enough stock
        rule_can_modify_job_order($user, $job);
        rule_assert_job_order_open_for_parts($job);

        $part = find_part($partId);
        if (!$part) {
            json_out(['error' => 'Part not found'], 404);
        }

        rule_assert_enough_stock($part, $quantityUsed);

        $unitPriceAtTime = round((float)$part['unit_price'], 2);
        $lineTotal = round($unitPriceAtTime * $quantityUsed, 2);

        $pdo = db();
        $pdo->beginTransaction();

        try {
            // Insert part record into job_order_parts
            $insStmt = $pdo->prepare('
                INSERT INTO job_order_parts (job_order_id, part_id, quantity_used, unit_price_at_time, line_total)
                VALUES (?, ?, ?, ?, ?)
            ');
            $insStmt->execute([$jobOrderId, $partId, $quantityUsed, $unitPriceAtTime, $lineTotal]);
            $newPartRecordId = (int)$pdo->lastInsertId();

            // Deduct stock_qty from parts catalog
            $stockStmt = $pdo->prepare('
                UPDATE parts
                SET stock_qty = stock_qty - ?
                WHERE part_id = ?
            ');
            $stockStmt->execute([$quantityUsed, $partId]);

            // Recalculate parts_total and grand_total
            $totals = recalculate_job_order_totals($jobOrderId);

            $pdo->commit();

            json_out([
                'job_order_part_id'  => $newPartRecordId,
                'job_order_id'       => $jobOrderId,
                'part_id'            => $partId,
                'part_name'          => $part['part_name'],
                'quantity_used'      => $quantityUsed,
                'unit_price_at_time' => $unitPriceAtTime,
                'line_total'         => $lineTotal,
                'updated_totals'     => $totals,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

    case 'DELETE':
        if (!$id) {
            json_out(['error' => 'Missing id'], 400);
        }

        $pdo = db();
        $stmt = $pdo->prepare('SELECT * FROM job_order_parts WHERE job_order_part_id = ?');
        $stmt->execute([$id]);
        $item = $stmt->fetch();

        if (!$item) {
            json_out(['error' => 'Job order part record not found'], 404);
        }

        $job = find_job_order((int)$item['job_order_id']);
        if (!$job) {
            json_out(['error' => 'Parent job order not found'], 404);
        }

        rule_can_modify_job_order($user, $job);
        rule_assert_job_order_open_for_parts($job);

        $pdo->beginTransaction();
        try {
            // Restore stock_qty to parts catalog
            $restoreStmt = $pdo->prepare('
                UPDATE parts
                SET stock_qty = stock_qty + ?
                WHERE part_id = ?
            ');
            $restoreStmt->execute([(int)$item['quantity_used'], (int)$item['part_id']]);

            // Delete the record
            $delStmt = $pdo->prepare('DELETE FROM job_order_parts WHERE job_order_part_id = ?');
            $delStmt->execute([$id]);

            // Recalculate totals
            $totals = recalculate_job_order_totals((int)$item['job_order_id']);

            $pdo->commit();
            json_out(['ok' => true, 'updated_totals' => $totals]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

    default:
        json_out(['error' => 'Method not allowed'], 405);
}