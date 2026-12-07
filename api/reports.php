<?php
declare(strict_types=1);

require_once __DIR__ . '/_rules.php';

require_role(['owner']);
$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'GET') {
    json_out(['error' => 'Method not allowed'], 405);
}

$date = isset($_GET['date']) && trim((string)$_GET['date']) !== ''
    ? trim((string)$_GET['date'])
    : date('Y-m-d');

$pdo = db();

// 1. Daily income summary for completed/released jobs on the selected date
$incomeStmt = $pdo->prepare("
    SELECT
        COUNT(*) AS completed_jobs_count,
        COALESCE(SUM(labor_fee), 0) AS labor_revenue,
        COALESCE(SUM(parts_total), 0) AS parts_revenue,
        COALESCE(SUM(grand_total), 0) AS total_income
    FROM job_orders
    WHERE status_stage IN ('completed', 'released')
      AND DATE(COALESCE(completed_at, created_at)) = ?
");
$incomeStmt->execute([$date]);
$dailyIncome = $incomeStmt->fetch();

// 2. Jobs-per-mechanic breakdown
$mechStmt = $pdo->query("
    SELECT
        u.user_id AS mechanic_id,
        u.full_name AS mechanic_name,
        COUNT(jo.job_order_id) AS total_assigned_jobs,
        SUM(CASE WHEN jo.status_stage IN ('completed', 'released') THEN 1 ELSE 0 END) AS completed_jobs,
        SUM(CASE WHEN jo.status_stage NOT IN ('completed', 'released') THEN 1 ELSE 0 END) AS active_jobs,
        COALESCE(SUM(CASE WHEN jo.status_stage IN ('completed', 'released') THEN jo.grand_total ELSE 0 END), 0) AS revenue_generated
    FROM users u
    LEFT JOIN job_orders jo ON jo.mechanic_id = u.user_id
    WHERE u.role = 'mechanic'
    GROUP BY u.user_id, u.full_name
    ORDER BY completed_jobs DESC, u.full_name ASC
");
$jobsPerMechanic = $mechStmt->fetchAll();

json_out([
    'date'              => $date,
    'daily_income'      => $dailyIncome,
    'jobs_per_mechanic' => $jobsPerMechanic,
]);