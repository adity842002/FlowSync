import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";

export default function Employees() {
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: ""
  });

  const [editingId, setEditingId] = useState(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showEmployeePassword, setShowEmployeePassword] =
    useState(false);

  const pageNavigationStyle = {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginBottom: "24px"
  };

  const navigationLinkStyle = {
    display: "inline-flex",
    alignItems: "center",
    padding: "10px 13px",
    borderRadius: "8px",
    border: "1px solid #2b364c",
    background: "#101827",
    color: "#b8c4dc",
    textDecoration: "none",
    fontSize: "12px",
    fontWeight: 600
  };

  const activeNavigationStyle = {
    ...navigationLinkStyle,
    background: "#252d51",
    borderColor: "#5865a5",
    color: "#aeb4ff"
  };

  async function loadEmployees() {
    try {
      setLoading(true);
      setError("");

      const data = await apiFetch("/employees");

      setEmployees(data.employees || []);
    } catch (error) {
      setError(error.message);

      if (
        error.message?.toLowerCase().includes("administrator") ||
        error.message?.includes("403")
      ) {
        navigate("/dashboard", { replace: true });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEmployees();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  function resetForm() {
    setForm({
      name: "",
      email: "",
      password: ""
    });

    setEditingId(null);
    setShowEmployeePassword(false);
  }

  function startEdit(employee) {
    setEditingId(employee.id);

    setForm({
      name: employee.name,
      email: employee.email,
      password: ""
    });

    setShowEmployeePassword(false);
    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");
    setSaving(true);

    try {
      if (editingId) {
        await apiFetch(`/employees/${editingId}`, {
          method: "PUT",

          body: JSON.stringify({
            name: form.name,
            email: form.email
          })
        });

        setMessage("Employee updated successfully.");
      } else {
        await apiFetch("/employees", {
          method: "POST",

          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password
          })
        });

        setMessage("Employee added successfully.");
      }

      resetForm();

      await loadEmployees();
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(employeeId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this employee?"
    );

    if (!confirmed) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await apiFetch(`/employees/${employeeId}`, {
        method: "DELETE"
      });

      setMessage("Employee deleted successfully.");

      await loadEmployees();
    } catch (error) {
      setError(error.message);
    }
  }

  return (
    <div className="employees-page">

      {/* PAGE NAVIGATION */}

      <nav
        aria-label="Main navigation"
        style={pageNavigationStyle}
      >
        <Link
          to="/dashboard"
          style={navigationLinkStyle}
        >
          ◈ Dashboard
        </Link>

        <span
          style={activeNavigationStyle}
          aria-current="page"
        >
          ◎ Employees
        </span>

        <Link
          to="/clients"
          style={navigationLinkStyle}
        >
          ▣ Clients
        </Link>

        <Link
          to="/contacts"
          style={navigationLinkStyle}
        >
          ◇ Contacts
        </Link>

        <Link
          to="/sales"
          style={navigationLinkStyle}
        >
          ◆ Sales
        </Link>

        <Link
          to="/activities"
          style={navigationLinkStyle}
        >
          ◷ Activities
        </Link>

        <Link
          to="/analytics"
          style={navigationLinkStyle}
        >
          ◉ Analytics
        </Link>
      </nav>

      {/* PAGE HEADER */}

      <div className="employees-header">

        <div>
          <p className="employees-label">
            Organization Management
          </p>

          <h1>
            Employees
          </h1>

          <p className="employees-description">
            Add and manage employees within your organization.
          </p>
        </div>

        <div className="employee-count">
          {employees.length}

          <span>
            employees
          </span>
        </div>

      </div>

      {/* SUCCESS MESSAGE */}

      {message && (
        <div className="employee-success">
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div className="employee-error">
          {error}
        </div>
      )}

      <div className="employee-grid">

        {/* EMPLOYEE FORM */}

        <section className="employee-form-card">

          <div className="employee-card-title">

            <h2>
              {editingId
                ? "Edit Employee"
                : "Add Employee"}
            </h2>

            <p>
              {editingId
                ? "Change the employee details below."
                : "Create a new employee account."}
            </p>

          </div>

          <form onSubmit={handleSubmit}>

            <label htmlFor="employee-name">
              Full Name
            </label>

            <input
              id="employee-name"
              type="text"
              name="name"
              placeholder="Rahul Sharma"
              value={form.name}
              onChange={handleChange}
              autoComplete="name"
              required
            />

            <label htmlFor="employee-email">
              Email Address
            </label>

            <input
              id="employee-email"
              type="email"
              name="email"
              placeholder="rahul@company.com"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />

            {!editingId && (
              <>
                <label htmlFor="employee-password">
                  Temporary Password
                </label>

                <div className="password-field">

                  <input
                    id="employee-password"
                    type={
                      showEmployeePassword
                        ? "text"
                        : "password"
                    }
                    name="password"
                    placeholder="Minimum 6 characters"
                    value={form.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowEmployeePassword(
                        !showEmployeePassword
                      )
                    }
                    aria-label={
                      showEmployeePassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showEmployeePassword
                      ? "Hide"
                      : "Show"}
                  </button>

                </div>
              </>
            )}

            <button
              type="submit"
              className="employee-primary-button"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update Employee"
                : "Add Employee"}
            </button>

            {editingId && (
              <button
                type="button"
                className="employee-cancel-button"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}

          </form>

        </section>

        {/* EMPLOYEE DIRECTORY */}

        <section className="employee-list-card">

          <div className="employee-card-title">

            <h2>
              Employee Directory
            </h2>

            <p>
              Employees belonging to this organization.
            </p>

          </div>

          {loading ? (
            <div className="employee-empty">
              Loading employees...
            </div>
          ) : employees.length === 0 ? (
            <div className="employee-empty">

              <strong>
                No employees yet
              </strong>

              <p>
                Add your first employee using the form.
              </p>

            </div>
          ) : (
            <div className="employee-table-wrapper">

              <table className="employee-table">

                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {employees.map((employee) => (
                    <tr key={employee.id}>

                      <td>
                        <strong>
                          {employee.name}
                        </strong>
                      </td>

                      <td>
                        {employee.email}
                      </td>

                      <td>
                        <span className="employee-role">
                          EMPLOYEE
                        </span>
                      </td>

                      <td>
                        <div className="employee-actions">

                          <button
                            type="button"
                            className="edit-button"
                            onClick={() =>
                              startEdit(employee)
                            }
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="delete-button"
                            onClick={() =>
                              handleDelete(employee.id)
                            }
                          >
                            Delete
                          </button>

                        </div>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>
          )}

        </section>

      </div>

    </div>
  );
}