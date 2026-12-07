import { useEffect, useState } from 'react'
import { api } from './api'
import './App.css'

const STAGES = ['pending', 'diagnosing', 'in_progress', 'completed', 'released']

const STAGE_LABELS = {
  pending: 'Pending',
  diagnosing: 'Diagnosing',
  in_progress: 'In Progress',
  completed: 'Completed',
  released: 'Released',
}

const DEMO_ACCOUNTS = [
  { label: 'Owner (Shop Admin)', email: 'owner@motofix.com' },
  { label: 'Mechanic Marco', email: 'marco@motofix.com' },
  { label: 'Mechanic Jun', email: 'jun@motofix.com' },
  { label: 'Customer Carlo', email: 'carlo@gmail.com' },
  { label: 'Customer Bea', email: 'bea@gmail.com' },
]

function peso(amount) {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export default function App() {
  // 3️⃣ Auth & session state
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [email, setEmail] = useState('owner@motofix.com')
  const [password, setPassword] = useState('password123')

  // Global feedback banners
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Navigation tabs
  const [activeTab, setActiveTab] = useState('jobs')

  // 1️⃣ & 2️⃣ Core resource states
  const [jobOrders, setJobOrders] = useState([])
  const [selectedJob, setSelectedJob] = useState(null)
  const [lookupNumber, setLookupNumber] = useState('')
  const [parts, setParts] = useState([])
  const [users, setUsers] = useState([])
  const [reportDate, setReportDate] = useState('2026-12-03')
  const [reportData, setReportData] = useState(null)

  // Form: New Job Order (Owner)
  const [newJob, setNewJob] = useState({
    customer_id: '',
    mechanic_id: '',
    plate_number: '',
    complaint: '',
    labor_fee: '300',
  })

  // Form: Edit Selected Job Order (Owner/Mechanic)
  const [editJob, setEditJob] = useState({
    status_stage: 'pending',
    mechanic_id: '',
    labor_fee: '0',
  })

  // Form: Add Part Used to Selected Job Order (Owner/Mechanic)
  const [addPartUsed, setAddPartUsed] = useState({
    part_id: '',
    quantity_used: 1,
  })

  // Form: Parts Catalog Add / Edit (Owner)
  const [partForm, setPartForm] = useState({
    part_id: null,
    part_name: '',
    unit_price: '',
    stock_qty: '',
  })

  // Form: New User (Owner)
  const [userForm, setUserForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: 'password123',
    role: 'customer',
  })

  function clearAlerts() {
    setErrorMsg('')
    setSuccessMsg('')
  }

  function showError(err) {
    setSuccessMsg('')
    const prefix = err.status ? `[HTTP ${err.status}] ` : ''
    setErrorMsg(`${prefix}${err.message}`)
  }

  function showSuccess(msg) {
    setErrorMsg('')
    setSuccessMsg(msg)
  }

  // Check active session on page load
  useEffect(() => {
    api
      .get('auth.php')
      .then((res) => {
        setUser(res.user)
      })
      .catch(() => {
        setUser(null)
      })
      .finally(() => setAuthLoading(false))
  }, [])

  // Load role-appropriate data once authenticated
  useEffect(() => {
    if (!user) return
    refreshAll()
  }, [user])

  async function refreshAll() {
    try {
      const [jobsList, partsList] = await Promise.all([
        api.get('job_orders.php'),
        api.get('parts.php'),
      ])
      setJobOrders(jobsList)
      setParts(partsList)

      if (partsList.length > 0 && !addPartUsed.part_id) {
        setAddPartUsed((prev) => ({ ...prev, part_id: String(partsList[0].part_id) }))
      }

      if (user.role === 'owner') {
        const [usersList, rep] = await Promise.all([
          api.get('users.php'),
          api.get(`reports.php?date=${encodeURIComponent(reportDate)}`),
        ])
        setUsers(usersList)
        setReportData(rep)

        const firstCustomer = usersList.find((u) => u.role === 'customer')
        const firstMechanic = usersList.find((u) => u.role === 'mechanic')
        setNewJob((prev) => ({
          ...prev,
          customer_id: prev.customer_id || (firstCustomer ? String(firstCustomer.user_id) : ''),
          mechanic_id: prev.mechanic_id || (firstMechanic ? String(firstMechanic.user_id) : ''),
        }))
      }
    } catch (err) {
      showError(err)
    }
  }

  // 3️⃣ Login & Logout handlers
  async function handleLogin(e) {
    e.preventDefault()
    clearAlerts()
    try {
      const res = await api.post('auth.php', { email, password })
      setUser(res.user)
      setSelectedJob(null)
      setActiveTab('jobs')
      showSuccess(`Welcome back, ${res.user.full_name} (${res.user.role})`)
    } catch (err) {
      showError(err)
    }
  }

  async function handleLogout() {
    clearAlerts()
    try {
      await api.del('auth.php')
    } catch {
      // Ignore logout network edge cases
    }
    setUser(null)
    setJobOrders([])
    setSelectedJob(null)
    setReportData(null)
  }

  // 4️⃣ Key Feature: Load full job order details + parts + billing breakdown
  async function openJobDetails(jobIdOrNumber, isNumber = false) {
    clearAlerts()
    try {
      const query = isNumber
        ? `job_orders.php?job_order_number=${encodeURIComponent(jobIdOrNumber.trim())}`
        : `job_orders.php?id=${jobIdOrNumber}`
      const detail = await api.get(query)
      setSelectedJob(detail)
      setEditJob({
        status_stage: detail.status_stage,
        mechanic_id: detail.mechanic_id ? String(detail.mechanic_id) : '',
        labor_fee: String(detail.labor_fee),
      })
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ Owner: Create Job Order
  async function handleCreateJob(e) {
    e.preventDefault()
    clearAlerts()
    try {
      const created = await api.post('job_orders.php', {
        customer_id: Number(newJob.customer_id),
        mechanic_id: newJob.mechanic_id ? Number(newJob.mechanic_id) : null,
        plate_number: newJob.plate_number,
        complaint: newJob.complaint,
        labor_fee: Number(newJob.labor_fee),
      })
      showSuccess(`Created Job Order ${created.job_order_number}`)
      setNewJob((prev) => ({ ...prev, plate_number: '', complaint: '' }))
      await refreshAll()
      await openJobDetails(created.job_order_id)
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ Owner / Mechanic: Update Job Order stage, mechanic, or labor fee
  async function handleUpdateJob(e) {
    e.preventDefault()
    if (!selectedJob) return
    clearAlerts()
    try {
      const payload =
        user.role === 'mechanic'
          ? { status_stage: editJob.status_stage }
          : {
              status_stage: editJob.status_stage,
              mechanic_id: editJob.mechanic_id ? Number(editJob.mechanic_id) : null,
              labor_fee: Number(editJob.labor_fee),
            }

      await api.put(`job_orders.php?id=${selectedJob.job_order_id}`, payload)
      showSuccess(`Updated ${selectedJob.job_order_number}`)
      await refreshAll()
      await openJobDetails(selectedJob.job_order_id)
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ & 4️⃣ Owner / Mechanic: Record replacement part used (deducts stock & recalculates grand_total)
  async function handleAddPartToJob(e) {
    e.preventDefault()
    if (!selectedJob) return
    clearAlerts()
    try {
      await api.post('job_order_parts.php', {
        job_order_id: selectedJob.job_order_id,
        part_id: Number(addPartUsed.part_id),
        quantity_used: Number(addPartUsed.quantity_used),
      })
      showSuccess('Part recorded, inventory deducted, and total recalculated.')
      setAddPartUsed((prev) => ({ ...prev, quantity_used: 1 }))
      await refreshAll()
      await openJobDetails(selectedJob.job_order_id)
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ Owner / Mechanic: Remove part from open job order (restores stock)
  async function handleRemovePartFromJob(jobOrderPartId) {
    if (!selectedJob) return
    clearAlerts()
    try {
      await api.del(`job_order_parts.php?id=${jobOrderPartId}`)
      showSuccess('Part removed, stock restored, and total recalculated.')
      await refreshAll()
      await openJobDetails(selectedJob.job_order_id)
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ Owner: Add or Edit Part in Catalog
  async function handleSavePart(e) {
    e.preventDefault()
    clearAlerts()
    try {
      const payload = {
        part_name: partForm.part_name,
        unit_price: Number(partForm.unit_price),
        stock_qty: Number(partForm.stock_qty),
      }
      if (partForm.part_id) {
        await api.put(`parts.php?id=${partForm.part_id}`, payload)
        showSuccess(`Updated part: ${partForm.part_name}`)
      } else {
        await api.post('parts.php', payload)
        showSuccess(`Added new part: ${partForm.part_name}`)
      }
      setPartForm({ part_id: null, part_name: '', unit_price: '', stock_qty: '' })
      await refreshAll()
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ Owner: Delete Part from Catalog
  async function handleDeletePart(partId) {
    clearAlerts()
    try {
      await api.del(`parts.php?id=${partId}`)
      showSuccess('Part deleted from catalog.')
      await refreshAll()
    } catch (err) {
      showError(err)
    }
  }

  // 2️⃣ Owner: Register New User
  async function handleCreateUser(e) {
    e.preventDefault()
    clearAlerts()
    try {
      await api.post('users.php', userForm)
      showSuccess(`Created ${userForm.role} account for ${userForm.full_name}`)
      setUserForm({
        full_name: '',
        email: '',
        phone_number: '',
        password: 'password123',
        role: 'customer',
      })
      await refreshAll()
    } catch (err) {
      showError(err)
    }
  }

  // Owner: Load Report for Date
  async function handleLoadReport(e) {
    e.preventDefault()
    clearAlerts()
    try {
      const rep = await api.get(`reports.php?date=${encodeURIComponent(reportDate)}`)
      setReportData(rep)
    } catch (err) {
      showError(err)
    }
  }

  if (authLoading) {
    return <div className="container"><p>Loading MotoFix session...</p></div>
  }

  // 3️⃣ LOGIN VIEW
  if (!user) {
    return (
      <div className="container login-wrapper">
        <div className="card login-card">
          <h1>MotoFix</h1>
          <p className="subtitle">Repair Shop Job Orders &amp; Automated Billing</p>

          {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

          <form onSubmit={handleLogin} className="stack">
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="btn-primary">Sign In</button>
          </form>

          <div className="demo-box">
            <p className="small-label">Quick Demo Accounts (password: <code>password123</code>)</p>
            <div className="demo-buttons">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEmail(acc.email)
                    setPassword('password123')
                  }}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const customers = users.filter((u) => u.role === 'customer')
  const mechanics = users.filter((u) => u.role === 'mechanic')
  const isJobLocked =
    selectedJob && (selectedJob.status_stage === 'completed' || selectedJob.status_stage === 'released')

  return (
    <div className="container">
      {/* Top Bar */}
      <header className="topbar">
        <div>
          <h1>MotoFix</h1>
          <span className="subtitle">Motorcycle Repair Job Orders</span>
        </div>
        <div className="user-bar">
          <span className={`role-badge role-${user.role}`}>{user.role.toUpperCase()}</span>
          <strong>{user.full_name}</strong>
          <button type="button" className="btn-secondary" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* Alerts */}
      {errorMsg && <div className="alert alert-error">{errorMsg}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      {/* Role Navigation */}
      <nav className="tabs">
        <button
          type="button"
          className={activeTab === 'jobs' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('jobs')}
        >
          Job Orders &amp; Status Lookup
        </button>
        {user.role === 'owner' && (
          <>
            <button
              type="button"
              className={activeTab === 'parts' ? 'tab active' : 'tab'}
              onClick={() => setActiveTab('parts')}
            >
              Parts Inventory
            </button>
            <button
              type="button"
              className={activeTab === 'users' ? 'tab active' : 'tab'}
              onClick={() => setActiveTab('users')}
            >
              Users &amp; Staff
            </button>
            <button
              type="button"
              className={activeTab === 'reports' ? 'tab active' : 'tab'}
              onClick={() => setActiveTab('reports')}
            >
              Daily Reports
            </button>
          </>
        )}
      </nav>

      {/* TAB 1: JOB ORDERS & LIVE STATUS LOOKUP */}
      {activeTab === 'jobs' && (
        <div className="stack">
          {/* 4️⃣ Key Feature: Job Order Number Lookup */}
          <section className="card">
            <h2>Live Job Order Status Lookup</h2>
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault()
                if (lookupNumber.trim()) openJobDetails(lookupNumber, true)
              }}
            >
              <input
                type="text"
                placeholder="Enter Job Order # (e.g., JO-2026-001)"
                value={lookupNumber}
                onChange={(e) => setLookupNumber(e.target.value)}
              />
              <button type="submit" className="btn-primary">Track Job Order</button>
            </form>
          </section>

          {/* 2️⃣ Owner Intake Form */}
          {user.role === 'owner' && (
            <section className="card">
              <h2>New Repair Job Order (Intake)</h2>
              <form onSubmit={handleCreateJob} className="grid-form">
                <label>
                  Customer
                  <select
                    value={newJob.customer_id}
                    onChange={(e) => setNewJob({ ...newJob, customer_id: e.target.value })}
                    required
                  >
                    <option value="">Select customer...</option>
                    {customers.map((c) => (
                      <option key={c.user_id} value={c.user_id}>
                        {c.full_name} ({c.phone_number})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Assign Mechanic
                  <select
                    value={newJob.mechanic_id}
                    onChange={(e) => setNewJob({ ...newJob, mechanic_id: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {mechanics.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Plate Number
                  <input
                    type="text"
                    placeholder="ABC-1234"
                    value={newJob.plate_number}
                    onChange={(e) => setNewJob({ ...newJob, plate_number: e.target.value })}
                    required
                  />
                </label>

                <label>
                  Labor Fee (₱)
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newJob.labor_fee}
                    onChange={(e) => setNewJob({ ...newJob, labor_fee: e.target.value })}
                    required
                  />
                </label>

                <label className="full-span">
                  Customer Complaint / Issue
                  <input
                    type="text"
                    placeholder="e.g., Oil change, brake pad wear, chain adjustment"
                    value={newJob.complaint}
                    onChange={(e) => setNewJob({ ...newJob, complaint: e.target.value })}
                    required
                  />
                </label>

                <div className="full-span">
                  <button type="submit" className="btn-primary">Create Job Order</button>
                </div>
              </form>
            </section>
          )}

          {/* Main Grid: Job Orders List + Selected Job Order Detail & Billing */}
          <div className="two-col">
            <section className="card">
              <h2>
                {user.role === 'owner'
                  ? 'All Shop Job Orders'
                  : user.role === 'mechanic'
                  ? 'My Assigned Job Orders'
                  : 'My Motorcycle Job Orders'}
              </h2>

              {jobOrders.length === 0 ? (
                <p className="muted">No job orders found.</p>
              ) : (
                <div className="job-list">
                  {jobOrders.map((jo) => (
                    <div
                      key={jo.job_order_id}
                      className={`job-item ${
                        selectedJob?.job_order_id === jo.job_order_id ? 'selected' : ''
                      }`}
                      onClick={() => openJobDetails(jo.job_order_id)}
                    >
                      <div className="job-item-top">
                        <strong>{jo.job_order_number}</strong>
                        <span className={`status-pill stage-${jo.status_stage}`}>
                          {STAGE_LABELS[jo.status_stage] || jo.status_stage}
                        </span>
                      </div>
                      <div className="job-item-mid">
                        <span>Plate: <strong>{jo.plate_number}</strong></span>
                        <span>Total: <strong>{peso(jo.grand_total)}</strong></span>
                      </div>
                      <p className="muted small-text">{jo.complaint}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Selected Job Order Details, Stage Updates, Parts Used, & Automated Billing */}
            <section className="card">
              <h2>Job Order Details &amp; Automated Billing</h2>
              {!selectedJob ? (
                <p className="muted">
                  Click any job order on the left or search by job order number above.
                </p>
              ) : (
                <div className="stack">
                  <div className="detail-header">
                    <div>
                      <h3>{selectedJob.job_order_number}</h3>
                      <p className="muted">Plate: {selectedJob.plate_number}</p>
                    </div>
                    <span className={`status-pill stage-${selectedJob.status_stage}`}>
                      {STAGE_LABELS[selectedJob.status_stage]}
                    </span>
                  </div>

                  {/* Visual Stage Tracker */}
                  <div className="stage-tracker">
                    {STAGES.map((st, idx) => {
                      const currentIdx = STAGES.indexOf(selectedJob.status_stage)
                      const done = idx <= currentIdx
                      return (
                        <div key={st} className={`stage-step ${done ? 'done' : ''}`}>
                          {STAGE_LABELS[st]}
                        </div>
                      )
                    })}
                  </div>

                  <div className="info-grid">
                    <div><strong>Customer:</strong> {selectedJob.customer_name}</div>
                    <div><strong>Mechanic:</strong> {selectedJob.mechanic_name || 'Unassigned'}</div>
                    <div className="full-span"><strong>Complaint:</strong> {selectedJob.complaint}</div>
                  </div>

                  {/* Owner / Mechanic Edit Form */}
                  {(user.role === 'owner' || user.role === 'mechanic') && (
                    <form onSubmit={handleUpdateJob} className="sub-box stack">
                      <h4>Update Repair Status {user.role === 'owner' && '& Assignment'}</h4>
                      <div className="grid-form">
                        <label>
                          Status Stage
                          <select
                            value={editJob.status_stage}
                            onChange={(e) =>
                              setEditJob({ ...editJob, status_stage: e.target.value })
                            }
                          >
                            {STAGES.map((st) => (
                              <option key={st} value={st}>
                                {STAGE_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </label>

                        {user.role === 'owner' && (
                          <>
                            <label>
                              Assigned Mechanic
                              <select
                                value={editJob.mechanic_id}
                                onChange={(e) =>
                                  setEditJob({ ...editJob, mechanic_id: e.target.value })
                                }
                              >
                                <option value="">Unassigned</option>
                                {mechanics.map((m) => (
                                  <option key={m.user_id} value={m.user_id}>
                                    {m.full_name}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label>
                              Labor Fee (₱)
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={editJob.labor_fee}
                                onChange={(e) =>
                                  setEditJob({ ...editJob, labor_fee: e.target.value })
                                }
                              />
                            </label>
                          </>
                        )}
                      </div>
                      <button type="submit" className="btn-primary">Save Job Update</button>
                    </form>
                  )}

                  {/* Installed Parts Table */}
                  <div className="sub-box stack">
                    <h4>Replacement Parts Installed</h4>
                    {selectedJob.parts && selectedJob.parts.length > 0 ? (
                      <table>
                        <thead>
                          <tr>
                            <th>Part</th>
                            <th>Qty</th>
                            <th>Unit Price</th>
                            <th>Line Total</th>
                            {(user.role === 'owner' || user.role === 'mechanic') && !isJobLocked && (
                              <th>Action</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {selectedJob.parts.map((p) => (
                            <tr key={p.job_order_part_id}>
                              <td>{p.part_name}</td>
                              <td>{p.quantity_used}</td>
                              <td>{peso(p.unit_price_at_time)}</td>
                              <td>{peso(p.line_total)}</td>
                              {(user.role === 'owner' || user.role === 'mechanic') && !isJobLocked && (
                                <td>
                                  <button
                                    type="button"
                                    className="btn-danger btn-sm"
                                    onClick={() => handleRemovePartFromJob(p.job_order_part_id)}
                                  >
                                    Remove
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="muted small-text">No parts recorded on this job yet.</p>
                    )}

                    {/* Record Part Used (Owner / Mechanic) */}
                    {(user.role === 'owner' || user.role === 'mechanic') && (
                      <form onSubmit={handleAddPartToJob} className="inline-form">
                        <select
                          value={addPartUsed.part_id}
                          onChange={(e) =>
                            setAddPartUsed({ ...addPartUsed, part_id: e.target.value })
                          }
                          required
                        >
                          {parts.map((pt) => (
                            <option key={pt.part_id} value={pt.part_id}>
                              {pt.part_name} — {peso(pt.unit_price)} (Stock: {pt.stock_qty})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          style={{ width: '80px' }}
                          value={addPartUsed.quantity_used}
                          onChange={(e) =>
                            setAddPartUsed({ ...addPartUsed, quantity_used: e.target.value })
                          }
                          required
                        />
                        <button type="submit" className="btn-primary">
                          + Add Part
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Automated Billing Summary */}
                  <div className="billing-box">
                    <div className="billing-row">
                      <span>Owner-Set Labor Fee:</span>
                      <strong>{peso(selectedJob.labor_fee)}</strong>
                    </div>
                    <div className="billing-row">
                      <span>Recorded Parts Total:</span>
                      <strong>{peso(selectedJob.parts_total)}</strong>
                    </div>
                    <div className="billing-row grand">
                      <span>Grand Total:</span>
                      <strong>{peso(selectedJob.grand_total)}</strong>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PARTS INVENTORY (OWNER ONLY) */}
      {activeTab === 'parts' && user.role === 'owner' && (
        <div className="stack">
          <section className="card">
            <h2>{partForm.part_id ? 'Edit Part' : 'Add New Part to Catalog'}</h2>
            <form onSubmit={handleSavePart} className="grid-form">
              <label>
                Part Name
                <input
                  type="text"
                  placeholder="e.g., Synthetic Engine Oil 1L"
                  value={partForm.part_name}
                  onChange={(e) => setPartForm({ ...partForm, part_name: e.target.value })}
                  required
                />
              </label>
              <label>
                Unit Price (₱)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={partForm.unit_price}
                  onChange={(e) => setPartForm({ ...partForm, unit_price: e.target.value })}
                  required
                />
              </label>
              <label>
                Stock Quantity
                <input
                  type="number"
                  min="0"
                  value={partForm.stock_qty}
                  onChange={(e) => setPartForm({ ...partForm, stock_qty: e.target.value })}
                  required
                />
              </label>
              <div className="inline-form">
                <button type="submit" className="btn-primary">
                  {partForm.part_id ? 'Update Part' : 'Add Part'}
                </button>
                {partForm.part_id && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      setPartForm({ part_id: null, part_name: '', unit_price: '', stock_qty: '' })
                    }
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="card">
            <h2>Parts Catalog &amp; Stock Levels</h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Part Name</th>
                  <th>Unit Price</th>
                  <th>Stock Qty</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((pt) => (
                  <tr key={pt.part_id}>
                    <td>{pt.part_id}</td>
                    <td>{pt.part_name}</td>
                    <td>{peso(pt.unit_price)}</td>
                    <td>
                      <span className={Number(pt.stock_qty) === 0 ? 'out-of-stock' : ''}>
                        {pt.stock_qty} {Number(pt.stock_qty) === 0 ? '(Out of Stock)' : ''}
                      </span>
                    </td>
                    <td className="inline-form">
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() =>
                          setPartForm({
                            part_id: pt.part_id,
                            part_name: pt.part_name,
                            unit_price: String(pt.unit_price),
                            stock_qty: String(pt.stock_qty),
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-sm"
                        onClick={() => handleDeletePart(pt.part_id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* TAB 3: USERS & STAFF (OWNER ONLY) */}
      {activeTab === 'users' && user.role === 'owner' && (
        <div className="stack">
          <section className="card">
            <h2>Register Customer or Mechanic</h2>
            <form onSubmit={handleCreateUser} className="grid-form">
              <label>
                Full Name
                <input
                  type="text"
                  value={userForm.full_name}
                  onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                />
              </label>
              <label>
                Phone Number
                <input
                  type="text"
                  value={userForm.phone_number}
                  onChange={(e) => setUserForm({ ...userForm, phone_number: e.target.value })}
                  required
                />
              </label>
              <label>
                Role
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                >
                  <option value="customer">Customer</option>
                  <option value="mechanic">Mechanic</option>
                  <option value="owner">Owner</option>
                </select>
              </label>
              <label>
                Initial Password
                <input
                  type="text"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  required
                />
              </label>
              <div>
                <button type="submit" className="btn-primary">Create Account</button>
              </div>
            </form>
          </section>

          <section className="card">
            <h2>Shop Users &amp; Mechanics</h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.user_id}>
                    <td>{u.user_id}</td>
                    <td>{u.full_name}</td>
                    <td>{u.email}</td>
                    <td>{u.phone_number}</td>
                    <td>
                      <span className={`role-badge role-${u.role}`}>{u.role}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* TAB 4: OWNER DAILY INCOME & MECHANIC REPORTS */}
      {activeTab === 'reports' && user.role === 'owner' && (
        <div className="stack">
          <section className="card">
            <h2>Daily Shop Income Report</h2>
            <form onSubmit={handleLoadReport} className="inline-form">
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary">Load Report</button>
            </form>

            {reportData && (
              <div className="kpi-grid">
                <div className="kpi-box">
                  <span className="muted">Completed / Released Jobs</span>
                  <strong>{reportData.daily_income.completed_jobs_count}</strong>
                </div>
                <div className="kpi-box">
                  <span className="muted">Labor Revenue</span>
                  <strong>{peso(reportData.daily_income.labor_revenue)}</strong>
                </div>
                <div className="kpi-box">
                  <span className="muted">Parts Revenue</span>
                  <strong>{peso(reportData.daily_income.parts_revenue)}</strong>
                </div>
                <div className="kpi-box highlight">
                  <span className="muted">Total Daily Income</span>
                  <strong>{peso(reportData.daily_income.total_income)}</strong>
                </div>
              </div>
            )}
          </section>

          {reportData && (
            <section className="card">
              <h2>Jobs Per Mechanic Breakdown</h2>
              <table>
                <thead>
                  <tr>
                    <th>Mechanic</th>
                    <th>Total Assigned</th>
                    <th>Active Jobs</th>
                    <th>Completed Jobs</th>
                    <th>Revenue Generated</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.jobs_per_mechanic.map((m) => (
                    <tr key={m.mechanic_id}>
                      <td>{m.mechanic_name}</td>
                      <td>{m.total_assigned_jobs}</td>
                      <td>{m.active_jobs}</td>
                      <td>{m.completed_jobs}</td>
                      <td><strong>{peso(m.revenue_generated)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}
    </div>
  )
}