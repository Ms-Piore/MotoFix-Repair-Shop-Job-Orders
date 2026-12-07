<?php
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';

const VALID_JOB_STAGES = [
    'pending',
    'diagnosing',
    'in_progress',
    'waiting_for_parts',
    'completed',
    'released',
];

const VALID_ROLES = [
    'customer',
    'mechanic',
    'owner',
];

function rule_assert_valid_stage(string $stage): void {
    if (!in_array($stage, VALID_JOB_STAGES, true)) {
        json_out([
            'error' => 'Invalid status_stage value',
            'allowed' => VALID_JOB_STAGES,
        ], 422);
    }
}

function rule_can_view_job_order(array $user, array $jobOrder): void {
    if ($user['role'] === 'owner') {
        return;
    }
    if ($user['role'] === 'mechanic' && (int)$jobOrder['mechanic_id'] === (int)$user['user_id']) {
        return;
    }
    if ($user['role'] === 'customer' && (int)$jobOrder['customer_id'] === (int)$user['user_id']) {
        return;
    }
    json_out(['error' => 'Forbidden: you do not have access to this job order'], 403);
}

function rule_can_modify_job_order(array $user, array $jobOrder): void {
    if ($user['role'] === 'owner') {
        return;
    }
    if ($user['role'] === 'mechanic' && (int)$jobOrder['mechanic_id'] === (int)$user['user_id']) {
        return;
    }
    json_out(['error' => 'Forbidden: only the shop owner or assigned mechanic can update this job order'], 403);
}

function rule_assert_job_order_open_for_parts(array $jobOrder): void {
    if (in_array($jobOrder['status_stage'], ['completed', 'released'], true)) {
        json_out([
            'error' => 'Rule violation: cannot modify parts on a completed or released job order',
        ], 409);
    }
}

function rule_assert_enough_stock(array $part, int $quantityUsed): void {
    if ($quantityUsed <= 0) {
        json_out(['error' => 'quantity_used must be greater than 0'], 422);
    }
    if ((int)$part['stock_qty'] < $quantityUsed) {
        json_out([
            'error' => 'Rule violation: insufficient stock for requested part',
            'available_stock' => (int)$part['stock_qty'],
            'requested' => $quantityUsed,
        ], 409);
    }
}

function rule_assert_mechanic_exists(int $mechanicId): void {
    $mech = find_user($mechanicId);
    if (!$mech || $mech['role'] !== 'mechanic' || (int)$mech['is_active'] !== 1) {
        json_out(['error' => 'Assigned mechanic must be an active user with role mechanic'], 422);
    }
}

function rule_assert_customer_exists(int $customerId): void {
    $cust = find_user($customerId);
    if (!$cust || $cust['role'] !== 'customer' || (int)$cust['is_active'] !== 1) {
        json_out(['error' => 'Customer must be an active user with role customer'], 422);
    }
}