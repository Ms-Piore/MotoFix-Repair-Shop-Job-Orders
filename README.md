
## My system: MotoFix

| **Developer:** | Kyla Jane Suyo Piore (BSIT-3D) |

### The problem in my own words
A motorcycle repair shop manually handles about 15 service requests daily using paper logs, leading to lost repair records and miscommunication. Customers frequently ask for status updates because they cannot track their repair progress, while mechanics lack a structured system to check parts availability or document completed work. MotoFix centralizes service booking, repair tracking, and inventory tracking to organize daily shop operations efficiently.

### Roles
| Role | What they can do |
| --- | --- |
| Customer | Submit repair and service requests, view estimated costs, and track real-time repair status. |
| Mechanic | View assigned service tasks, update repair progress status, and log parts used for each job.|

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | id, name, email, password, role, phone, created_at|
| service_requests | id, status, description, estimated_cost, created_at|
| inventory_parts| id, part_name, stock_quantity, unit_price, status |

### Key feature
The system computes the total repair bill by automatically combining labor charges and the cost of installed parts while validating available stock quantities. This calculation and stock deduction must be validated in PHP to prevent invalid billing amounts or negative inventory levels if two mechanics log parts simultaneously.
### Rules (who can do what)
- Customers can only view and track their own service requests and cannot alter mechanic notes or prices.
- Mechanics can update task statuses and assign inventory parts to jobs, but cannot modify customer account details.
- Stock quantities for repair parts must automatically decrease in the database only when a mechanic completes a job status update.