
## My system: MotoFix: Repair Shop Job Orders

| **Developer:** | Kyla Jane Suyo Piore (BSIT-3D) |

### The problem in my own words
MotoFix currently relies on paper tickets to track 15 to 25 motorcycle repairs per day. Because everything is recorded manually, customers frequently call to check on repair progress, and the shop owner lacks clear visibility into which mechanic worked on a bike and which replacement parts were installed. To solve this, the system will replace paper tracking with a structured job order workflow covering intake, mechanic assignment, repair stages, parts and labor billing, status lookup, and daily shop reports.

### Roles
| Role | What they can do |
| --- | --- |
| Customer | Look up their own job orders by job order number and check current repair status. |
| Mechanic | View job orders assigned to them, update repair status stages, and record parts used on those jobs. |
| Owner | Create job orders, set labor charges, assign mechanics, manage core records/resources, and view daily income and jobs-per-mechanic reports. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | user_id, full_name, email, phone_number, password_hash, role , is_active, created_at|
| Parts | part_id, part_name, unit_price, stock_qty|
| Job Orders| job_order_id, job_order_number, customer_id , mechanic_id , plate_number, complaint, status_stage, labor_fee, parts_total, grand_total, created_at, completed_at |
| Job Order Parts | job_order_part_id, job_order_id , part_id , quantity_used, unit_price_at_time, line_total|

### Key feature
Automated repair billing with real-time job order status lookup: The system automatically calculates the total repair cost (grand_total) by combining recorded parts used (parts_total) and owner-set labor fees (labor_fee), while letting customers look up their motorcycle's live repair progress anytime using their unique job_order_number.

### Rules (who can do what)
- Customer - can view only their own job orders and check repair progress.
- Mechanic - Can view only job orders assigned to them, update their repair status stages, and add/manage parts used on those assigned jobs.
- Owner - has full system access to create job orders, set labor prices, assign mechanics, manage users, manage the parts catalog, and view daily income and jobs-per-mechanic reports.