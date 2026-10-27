
import {
  useCallback,
  useEffect,
  useState
} from "react";

import {
  Link,
  useNavigate
} from "react-router-dom";

import { apiFetch } from "../api";
import "./SalesSearch.css";

const stages = [
  "LEAD",
  "INTERESTED",
  "MEETING",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST"
];

const stageNames = {
  LEAD: "Lead",
  INTERESTED: "Interested",
  MEETING: "Meeting",
  PROPOSAL: "Proposal",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost"
};

/* FORMAT CURRENCY */

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

/* FORMAT DATE SAFELY */

function formatDate(date) {
  if (!date) {
    return "Not specified";
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Invalid date";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

/* VALIDATE SALES FORM */

function validateDealForm(form) {
  const title = form.title.trim();

  if (!title) {
    return "Opportunity title is required.";
  }

  if (title.length > 150) {
    return "Opportunity title cannot exceed 150 characters.";
  }

  if (!form.clientId) {
    return "Please select a client.";
  }

  if (
    form.value === "" ||
    !Number.isFinite(Number(form.value)) ||
    Number(form.value) < 0
  ) {
    return "Enter a valid non-negative deal value.";
  }

  if (!stages.includes(form.stage)) {
    return "Please select a valid sales stage.";
  }

  if (form.expectedClose) {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(form.expectedClose)) {
      return "Please enter a valid expected close date.";
    }

    const parsedDate = new Date(
      `${form.expectedClose}T00:00:00.000Z`
    );

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !==
        form.expectedClose
    ) {
      return "Please enter a valid expected close date.";
    }
  }

  return "";
}

export default function Sales() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [deals, setDeals] = useState([]);
  const [clients, setClients] = useState([]);

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("ALL");

  const [totalPipelineValue, setTotalPipelineValue] =
    useState(0);

  const [employeePipeline, setEmployeePipeline] =
    useState([]);

  const [form, setForm] = useState({
    title: "",
    clientId: "",
    value: "",
    stage: "LEAD",
    expectedClose: ""
  });

  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  /* LOAD USER AND CLIENTS */

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [userData, clientData] = await Promise.all([
          apiFetch("/auth/me"),
          apiFetch("/clients")
        ]);

        setUser(userData.user);
        setClients(clientData.clients || []);
      } catch (err) {
        console.error(err);

        setError(
          err.message || "Unable to load sales data."
        );
      }
    }

    loadInitialData();
  }, []);

  /* LOAD DEALS WITH SEARCH AND FILTERS */

  const loadDeals = useCallback(
    async (searchTerm, selectedStage) => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams();

        if (searchTerm.trim()) {
          params.set("search", searchTerm.trim());
        }

        if (selectedStage !== "ALL") {
          params.set("stage", selectedStage);
        }

        const query = params.toString()
          ? `?${params.toString()}`
          : "";

        const data = await apiFetch(`/deals${query}`);

        setDeals(data.deals || []);

        setTotalPipelineValue(
          Number(data.totalPipelineValue || 0)
        );

        setEmployeePipeline(
          data.employeePipeline || []
        );
      } catch (err) {
        console.error(err);

        setError(
          err.message || "Unable to load opportunities."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  /* AUTOMATIC SEARCH AND FILTER */

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDeals(search, stageFilter);
    }, 300);

    return () => clearTimeout(timer);
  }, [search, stageFilter, loadDeals]);

  /* FORM INPUT */

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));

    setError("");
  }

  /* RESET FORM */

  function resetForm() {
    setForm({
      title: "",
      clientId: "",
      value: "",
      stage: "LEAD",
      expectedClose: ""
    });

    setEditingId(null);
    setError("");
  }

  /* EDIT DEAL */

  function startEdit(deal) {
    setEditingId(deal.id);

    setForm({
      title: deal.title || "",
      clientId: deal.clientId || "",
      value: String(deal.value ?? ""),
      stage: deal.stage || "LEAD",
      expectedClose: deal.expectedClose
        ? new Date(deal.expectedClose)
            .toISOString()
            .slice(0, 10)
        : ""
    });

    setError("");
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  /* CREATE OR UPDATE DEAL */

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const validationError = validateDealForm(form);

    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = {
      title: form.title.trim(),
      clientId: form.clientId,
      value: Number(form.value),
      stage: form.stage,
      expectedClose: form.expectedClose || null
    };

    try {
      setSaving(true);

      if (editingId) {
        await apiFetch(`/deals/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });

        setMessage("Opportunity updated successfully.");
      } else {
        await apiFetch("/deals", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        setMessage("Opportunity created successfully.");
      }

      resetForm();

      await loadDeals(search, stageFilter);
    } catch (err) {
      console.error(err);

      setError(
        err.message || "Unable to save opportunity."
      );
    } finally {
      setSaving(false);
    }
  }

  /* CHANGE DEAL STAGE */

  async function handleStageChange(deal, newStage) {
    if (deal.stage === newStage) {
      return;
    }

    if (!stages.includes(newStage)) {
      setError("Please select a valid sales stage.");
      return;
    }

    setError("");
    setMessage("");

    try {
      await apiFetch(`/deals/${deal.id}/stage`, {
        method: "PUT",
        body: JSON.stringify({
          stage: newStage
        })
      });

      setMessage(
        `Opportunity moved to ${stageNames[newStage]}.`
      );

      await loadDeals(search, stageFilter);
    } catch (err) {
      console.error(err);

      setError(
        err.message || "Unable to change deal stage."
      );
    }
  }

  /* DELETE DEAL */

  async function handleDelete(dealId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this opportunity?"
    );

    if (!confirmed) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await apiFetch(`/deals/${dealId}`, {
        method: "DELETE"
      });

      setMessage("Opportunity deleted successfully.");

      if (editingId === dealId) {
        resetForm();
      }

      await loadDeals(search, stageFilter);
    } catch (err) {
      console.error(err);

      setError(
        err.message || "Unable to delete opportunity."
      );
    }
  }

  /* CLEAR FILTERS */

  function clearFilters() {
    setSearch("");
    setStageFilter("ALL");
    setError("");
    setMessage("");
  }

  /* LOGOUT */

  function logout() {
    localStorage.removeItem("flowsync_token");
    localStorage.removeItem("flowsync_user");

    navigate("/login", {
      replace: true
    });
  }

  /* SUMMARY DATA */

  const activeDeals = deals.filter(
    (deal) => !["WON", "LOST"].includes(deal.stage)
  );

  const wonDeals = deals.filter(
    (deal) => deal.stage === "WON"
  );

  return (
    <div className="sales-page">

      {/* SIDEBAR */}

      <aside className="sales-sidebar">

        <div className="sales-brand">

          <div className="sales-logo">
            F
          </div>

          <div>
            <h2>FlowSync</h2>
            <p>Business Platform</p>
          </div>

        </div>

        <div className="sales-nav-heading">
          Workspace
        </div>

        {/* NAVIGATION */}

        <nav className="sales-nav">

          <Link to="/dashboard">
            <span>◈</span>
            Dashboard
          </Link>

          {user?.role === "ADMIN" && (
            <Link to="/employees">
              <span>◎</span>
              Employees
            </Link>
          )}

          <Link to="/clients">
            <span>▣</span>
            Clients
          </Link>

          <Link to="/contacts">
            <span>◇</span>
            Contacts
          </Link>

          <Link to="/sales" className="active">
            <span>◆</span>
            Sales
          </Link>

          <Link to="/activities">
            <span>◷</span>
            Activities
          </Link>

          <Link to="/analytics">
            <span>◉</span>
            Analytics
          </Link>

        </nav>

        {/* USER AND LOGOUT */}

        <div className="sales-sidebar-bottom">

          <div className="sales-user">

            <div className="sales-user-avatar">
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </div>

            <div>
              <strong>{user?.name || "User"}</strong>
              <span>{user?.role || "USER"}</span>
            </div>

          </div>

          <button
            type="button"
            className="sales-logout"
            onClick={logout}
          >
            Logout
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="sales-main">

        {/* HEADER */}

        <header className="sales-header">

          <div>
            <p className="sales-eyebrow">
              BUSINESS MANAGEMENT
            </p>

            <h1>Sales Pipeline</h1>

            <p>
              Manage opportunities, track progress and find deals quickly.
            </p>
          </div>

          <div className="sales-header-user">
            {user?.name || ""}
          </div>

        </header>

        {/* SUCCESS MESSAGE */}

        {message && (
          <div
            className="sales-message sales-success"
            role="status"
            aria-live="polite"
          >
            {message}
          </div>
        )}

        {/* ERROR MESSAGE */}

        {error && (
          <div
            className="sales-message sales-error"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section className="sales-summary">

          <div className="sales-summary-card">
            <span>Total Opportunities</span>
            <strong>{deals.length}</strong>
          </div>

          <div className="sales-summary-card">
            <span>Active Deals</span>
            <strong>{activeDeals.length}</strong>
          </div>

          <div className="sales-summary-card">
            <span>Won Deals</span>
            <strong>{wonDeals.length}</strong>
          </div>

          <div className="sales-summary-card">
            <span>Matching Pipeline Value</span>
            <strong>
              {formatCurrency(totalPipelineValue)}
            </strong>
          </div>

        </section>

        {/* CREATE OR EDIT OPPORTUNITY */}

        <section className="sales-form-card">

          <div className="sales-section-header">

            <div>
              <h2>
                {editingId
                  ? "Edit Opportunity"
                  : "Create Opportunity"}
              </h2>

              <p>
                Enter sales opportunity details.
              </p>
            </div>

          </div>

          <form
            className="sales-form"
            onSubmit={handleSubmit}
          >

            <div className="sales-form-field">

              <label htmlFor="deal-title">
                Opportunity Title
              </label>

              <input
                id="deal-title"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="Website Development Project"
                maxLength={150}
                required
              />

            </div>

            <div className="sales-form-field">

              <label htmlFor="deal-client">
                Client
              </label>

              <select
                id="deal-client"
                name="clientId"
                value={form.clientId}
                onChange={handleChange}
                required
              >

                <option value="">
                  Select a client
                </option>

                {clients.map((client) => (
                  <option
                    key={client.id}
                    value={client.id}
                  >
                    {client.name} — {client.company}
                  </option>
                ))}

              </select>

              {clients.length === 0 && (
                <small>
                  Add a client before creating an opportunity.
                </small>
              )}

            </div>

            <div className="sales-form-field">

              <label htmlFor="deal-value">
                Deal Value (₹)
              </label>

              <input
                id="deal-value"
                type="number"
                name="value"
                min="0"
                step="0.01"
                value={form.value}
                onChange={handleChange}
                placeholder="50000"
                required
              />

            </div>

            <div className="sales-form-field">

              <label htmlFor="deal-stage">
                Stage
              </label>

              <select
                id="deal-stage"
                name="stage"
                value={form.stage}
                onChange={handleChange}
                required
              >

                {stages.map((stage) => (
                  <option key={stage} value={stage}>
                    {stageNames[stage]}
                  </option>
                ))}

              </select>

            </div>

            <div className="sales-form-field">

              <label htmlFor="deal-close">
                Expected Close Date
              </label>

              <input
                id="deal-close"
                type="date"
                name="expectedClose"
                value={form.expectedClose}
                onChange={handleChange}
              />

            </div>

            <div className="sales-form-actions">

              <button
                type="submit"
                className="sales-primary-button"
                disabled={saving || clients.length === 0}
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Opportunity"
                  : "Create Opportunity"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="sales-secondary-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>
              )}

            </div>

          </form>

        </section>

        {/* SEARCH AND FILTER */}

        <section className="sales-directory">

          <div className="sales-section-header">

            <div>
              <h2>Sales Opportunities</h2>

              <p>
                Search by opportunity title, client name or company.
              </p>
            </div>

          </div>

          <div className="sales-filters">

            <div className="sales-search-field">

              <span aria-hidden="true">
                ⌕
              </span>

              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setMessage("");
                }}
                placeholder="Search opportunities..."
                aria-label="Search opportunities"
              />

            </div>

            <select
              className="sales-stage-filter"
              value={stageFilter}
              onChange={(event) => {
                setStageFilter(event.target.value);
                setMessage("");
              }}
              aria-label="Filter opportunities by stage"
            >

              <option value="ALL">
                All Stages
              </option>

              {stages.map((stage) => (
                <option key={stage} value={stage}>
                  {stageNames[stage]}
                </option>
              ))}

            </select>

            {(search || stageFilter !== "ALL") && (
              <button
                type="button"
                className="sales-secondary-button"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            )}

          </div>

          <div className="sales-results-count">
            {loading
              ? "Loading opportunities..."
              : `${deals.length} matching opportunities`}
          </div>

          {/* PIPELINE */}

          {loading ? (

            <div className="sales-empty">
              Loading sales opportunities...
            </div>

          ) : deals.length === 0 ? (

            <div className="sales-empty">

              <h3>
                {search || stageFilter !== "ALL"
                  ? "No matching opportunities"
                  : "No opportunities yet"}
              </h3>

              <p>
                {search || stageFilter !== "ALL"
                  ? "Try another search term or stage."
                  : "Create your first opportunity using the form above."}
              </p>

              {(search || stageFilter !== "ALL") && (
                <button
                  type="button"
                  className="sales-secondary-button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              )}

            </div>

          ) : (

            <div className="sales-pipeline">

              {stages.map((stage) => {
                const stageDeals = deals.filter(
                  (deal) => deal.stage === stage
                );

                return (
                  <section
                    className="sales-column"
                    key={stage}
                  >

                    <div className="sales-column-header">
                      <h3>{stageNames[stage]}</h3>
                      <span>{stageDeals.length}</span>
                    </div>

                    {stageDeals.length === 0 ? (

                      <p className="sales-column-empty">
                        No deals
                      </p>

                    ) : (

                      stageDeals.map((deal) => (
                        <article
                          className="sales-deal-card"
                          key={deal.id}
                        >

                          <h4>{deal.title}</h4>

                          <p className="sales-deal-client">
                            {deal.client?.name || "Unknown Client"}
                          </p>

                          <strong className="sales-deal-value">
                            {formatCurrency(deal.value)}
                          </strong>

                          <div className="sales-deal-date">
                            Expected close:{" "}
                            {formatDate(deal.expectedClose)}
                          </div>

                          {user?.role === "ADMIN" &&
                            deal.createdBy && (
                              <div className="sales-created-by">
                                Created by: {deal.createdBy.name}
                              </div>
                            )}

                          <label className="sales-card-stage-label">
                            Change stage
                          </label>

                          <select
                            className="sales-card-stage"
                            value={deal.stage}
                            onChange={(event) =>
                              handleStageChange(
                                deal,
                                event.target.value
                              )
                            }
                          >

                            {stages.map((option) => (
                              <option
                                key={option}
                                value={option}
                              >
                                {stageNames[option]}
                              </option>
                            ))}

                          </select>

                          <div className="sales-deal-actions">

                            <button
                              type="button"
                              className="sales-edit-button"
                              onClick={() => startEdit(deal)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="sales-delete-button"
                              onClick={() => handleDelete(deal.id)}
                            >
                              Delete
                            </button>

                          </div>

                        </article>
                      ))
                    )}

                  </section>
                );
              })}

            </div>

          )}

        </section>

        {/* ADMIN EMPLOYEE PIPELINE */}

        {user?.role === "ADMIN" && (
          <section className="sales-directory sales-employee-pipeline">

            <div className="sales-section-header">

              <div>
                <h2>Employee Pipeline</h2>

                <p>
                  Pipeline totals for opportunities matching the current filters.
                </p>
              </div>

            </div>

            {employeePipeline.length === 0 ? (

              <div className="sales-empty">
                No employee pipeline data available for these filters.
              </div>

            ) : (

              <div className="sales-table-wrapper">

                <table className="sales-table">

                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Email</th>
                      <th>Opportunities</th>
                      <th>Pipeline Value</th>
                    </tr>
                  </thead>

                  <tbody>

                    {employeePipeline.map((employee) => (
                      <tr key={employee.employeeId}>
                        <td>{employee.employeeName}</td>
                        <td>{employee.employeeEmail}</td>
                        <td>{employee.dealCount}</td>
                        <td>
                          {formatCurrency(employee.pipelineValue)}
                        </td>
                      </tr>
                    ))}

                  </tbody>

                </table>

              </div>

            )}

          </section>
        )}

      </main>

    </div>
  );
}
