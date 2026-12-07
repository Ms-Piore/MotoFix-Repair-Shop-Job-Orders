-- Your tables and sample data.
-- The server imports this file into YOUR database whenever it changes
-- (that resets the tables, so keep your sample data in here).
-- Do NOT add CREATE DATABASE or USE lines; the server picks the database for you.

-- Drop tables in reverse order of dependencies to allow clean resets
DROP TABLE IF EXISTS job_order_parts;
DROP TABLE IF EXISTS job_orders;
DROP TABLE IF EXISTS parts;
DROP TABLE IF EXISTS users;

-- 1. USERS TABLE (Login & Role Management)
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone_number VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('customer', 'mechanic', 'owner') NOT NULL DEFAULT 'customer',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. PARTS TABLE (Catalog & Inventory)
CREATE TABLE parts (
    part_id INT AUTO_INCREMENT PRIMARY KEY,
    part_name VARCHAR(100) NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    stock_qty INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. JOB ORDERS TABLE (Core Workflow & Billing)
CREATE TABLE job_orders (
    job_order_id INT AUTO_INCREMENT PRIMARY KEY,
    job_order_number VARCHAR(20) NOT NULL UNIQUE,
    customer_id INT NOT NULL,
    mechanic_id INT NULL,
    plate_number VARCHAR(20) NOT NULL,
    complaint TEXT NOT NULL,
    status_stage ENUM('pending', 'diagnosing', 'in_progress', 'waiting_for_parts', 'completed', 'released') NOT NULL DEFAULT 'pending',
    labor_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    parts_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    grand_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL DEFAULT NULL,
    FOREIGN KEY (customer_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    FOREIGN KEY (mechanic_id) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. JOB ORDER PARTS TABLE (Parts Installed per Job)
CREATE TABLE job_order_parts (
    job_order_part_id INT AUTO_INCREMENT PRIMARY KEY,
    job_order_id INT NOT NULL,
    part_id INT NOT NULL,
    quantity_used INT NOT NULL,
    unit_price_at_time DECIMAL(10, 2) NOT NULL,
    line_total DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (job_order_id) REFERENCES job_orders(job_order_id) ON DELETE CASCADE,
    FOREIGN KEY (part_id) REFERENCES parts(part_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SAMPLE DATA (Designed to test PASS and FAIL rules in Activity #4)
-- Password for all sample accounts below is: password123
-- ============================================================================

INSERT INTO users (user_id, full_name, email, phone_number, password_hash, role, is_active) VALUES
(1, 'Shop Owner', 'owner@motofix.com', '09171110001', '$2y$12$cvEZTp5BtfWuukkN0juwnu/jtWPIPYKNmqMrzKxtfftZiTjgA/EkG', 'owner', 1),
(2, 'Mechanic Marco', 'marco@motofix.com', '09171110002', '$2y$12$cvEZTp5BtfWuukkN0juwnu/jtWPIPYKNmqMrzKxtfftZiTjgA/EkG', 'mechanic', 1),
(3, 'Mechanic Jun', 'jun@motofix.com', '09171110003', '$2y$12$cvEZTp5BtfWuukkN0juwnu/jtWPIPYKNmqMrzKxtfftZiTjgA/EkG', 'mechanic', 1),
(4, 'Customer Carlo', 'carlo@gmail.com', '09171110004', '$2y$12$cvEZTp5BtfWuukkN0juwnu/jtWPIPYKNmqMrzKxtfftZiTjgA/EkG', 'customer', 1),
(5, 'Customer Bea', 'bea@gmail.com', '09171110005', '$2y$12$cvEZTp5BtfWuukkN0juwnu/jtWPIPYKNmqMrzKxtfftZiTjgA/EkG', 'customer', 1);

INSERT INTO parts (part_id, part_name, unit_price, stock_qty) VALUES
(1, 'Synthetic Engine Oil 1L', 450.00, 20),
(2, 'Front Brake Pads', 350.00, 10),
(3, 'Spark Plug', 180.00, 15),
(4, 'Drive Chain Set (Out of Stock Test)', 1200.00, 0);

INSERT INTO job_orders (job_order_id, job_order_number, customer_id, mechanic_id, plate_number, complaint, status_stage, labor_fee, parts_total, grand_total, completed_at) VALUES
(1, 'JO-2026-001', 4, 2, 'ABC-1234', 'Change oil and brake check', 'in_progress', 300.00, 800.00, 1100.00, NULL),
(2, 'JO-2026-002', 5, 3, 'XYZ-9876', 'Engine misfiring / hard starting', 'completed', 500.00, 180.00, 680.00, '2026-12-03 14:30:00');

INSERT INTO job_order_parts (job_order_part_id, job_order_id, part_id, quantity_used, unit_price_at_time, line_total) VALUES
(1, 1, 1, 1, 450.00, 450.00),
(2, 1, 2, 1, 350.00, 350.00),
(3, 2, 3, 1, 180.00, 180.00);