<?php
declare(strict_types=1);

require_once __DIR__ . '/_rules.php';

$user = require_auth();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

switch ($method) {
    case 'GET':
        if ($id) {
            $part = find_part($id);
            if (!$part) {
                json_out(['error' => 'Part not found'], 404);
            }
            json_out($part);
        }

        $stmt = db()->query('SELECT part_id, part_name, unit_price, stock_qty FROM parts ORDER BY part_name ASC');
        json_out($stmt->fetchAll());

    case 'POST':
        require_role(['owner']);
        $in = json_in();

        $partName = trim((string)($in['part_name'] ?? ''));
        $unitPrice = round((float)($in['unit_price'] ?? 0), 2);
        $stockQty = (int)($in['stock_qty'] ?? 0);

        if ($partName === '' || mb_strlen($partName) > 100) {
            json_out(['error' => 'part_name is required (max 100 characters)'], 422);
        }
        if ($unitPrice < 0 || $stockQty < 0) {
            json_out(['error' => 'unit_price and stock_qty cannot be negative'], 422);
        }

        $stmt = db()->prepare('INSERT INTO parts (part_name, unit_price, stock_qty) VALUES (?, ?, ?)');
        $stmt->execute([$partName, $unitPrice, $stockQty]);

        $newId = (int)db()->lastInsertId();
        json_out(find_part($newId), 201);

    case 'PUT':
        require_role(['owner']);
        if (!$id) {
            json_out(['error' => 'Missing id'], 400);
        }

        $part = find_part($id);
        if (!$part) {
            json_out(['error' => 'Part not found'], 404);
        }

        $in = json_in();
        $partName = isset($in['part_name']) ? trim((string)$in['part_name']) : $part['part_name'];
        $unitPrice = isset($in['unit_price']) ? round((float)$in['unit_price'], 2) : (float)$part['unit_price'];
        $stockQty = isset($in['stock_qty']) ? (int)$in['stock_qty'] : (int)$part['stock_qty'];

        if ($partName === '' || mb_strlen($partName) > 100) {
            json_out(['error' => 'part_name is required (max 100 characters)'], 422);
        }
        if ($unitPrice < 0 || $stockQty < 0) {
            json_out(['error' => 'unit_price and stock_qty cannot be negative'], 422);
        }

        $stmt = db()->prepare('UPDATE parts SET part_name = ?, unit_price = ?, stock_qty = ? WHERE part_id = ?');
        $stmt->execute([$partName, $unitPrice, $stockQty, $id]);

        json_out(find_part($id));

    case 'DELETE':
        require_role(['owner']);
        if (!$id) {
            json_out(['error' => 'Missing id'], 400);
        }

        $part = find_part($id);
        if (!$part) {
            json_out(['error' => 'Part not found'], 404);
        }

        // Prevent deleting a part referenced by job_order_parts
        $checkStmt = db()->prepare('SELECT COUNT(*) AS cnt FROM job_order_parts WHERE part_id = ?');
        $checkStmt->execute([$id]);
        if ((int)($checkStmt->fetch()['cnt'] ?? 0) > 0) {
            json_out(['error' => 'Rule violation: cannot delete a part already used in job orders'], 409);
        }

        db()->prepare('DELETE FROM parts WHERE part_id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}