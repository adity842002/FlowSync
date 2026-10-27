
import {
  useCallback,
  useEffect,
  useState
} from "react";

import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import "./ClientsSearch.css";

function validateClientForm(form) {
  const name = form.name.trim();
  const company = form.company.trim();
  const email = form.email.trim();
  const phone = form.phone.trim();
  const address = form.address.trim();

  if (!name || !company || !email) {
    return "Name, company and email are required.";
  }

  if (name.length > 100) {
    return "Contact name cannot exceed 100 characters.";
  }

  if (company.length > 150) {
    return "Company name cannot exceed 150 characters.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Please enter a valid email address.";
  }

  if (email.length > 254) {
    return "Email address is too long.";
  }

  if (phone) {
    if (!/^\+?[\d\s().-]+$/.test(phone)) {
      return "Phone number contains invalid characters.";
    }

    const digits = phone.replace(/\D/g, "");

    if (digits.length < 7 || digits.length > 15) {
      return "Phone number must contain 7 to 15 digits.";
    }
  }

  if (address.length > 250) {
    return "Address cannot exceed 250 characters.";
  }

  return "";
}

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");
  const [user, setUser] = useState(null);

  const [form, setForm] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    address: ""
  });

  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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

  /* LOAD CURRENT USER */

  useEffect(() => {
    async function loadUser() {
      try {
        const data = await apiFetch("/auth/me");
        setUser(data.user);
      } catch (err) {
        console.error("Unable to load user:", err);
      }
    }

    loadUser();
  }, []);

  /* LOAD CLIENTS */

  const loadClients = useCallback(
    async (searchTerm = "") => {
      try {
        setLoading(true);
        setError("");

        const term = searchTerm.trim();

        const query = term
          ? `?search=${encodeURIComponent(term)}`
          : "";

        const data = await apiFetch(`/clients${query}`);

        setClients(data.clients || []);
      } catch (err) {
        setError(
          err.message || "Unable to load clients."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  /* AUTOMATIC SEARCH */

  useEffect(() => {
    const timer = setTimeout(() => {
      loadClients(search);
    }, 300);

    return () => clearTimeout(timer);
  }, [search, loadClients]);

  /* HANDLE INPUT */

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,
      [name]: value
    }));

    setError("");
  }

  /* RESET FORM */

  function resetForm() {
    setForm({
      name: "",
      company: "",
      email: "",
      phone: "",
      address: ""
    });

    setEditingId(null);
    setError("");
  }

  /* EDIT CLIENT */

  function startEdit(client) {
    setEditingId(client.id);

    setForm({
      name: client.name || "",
      company: client.company || "",
      email: client.email || "",
      phone: client.phone || "",
      address: client.address || ""
    });

    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  /* ADD OR UPDATE CLIENT */

  async function handleSubmit(event) {
    event.preventDefault();

    setMessage("");
    setError("");

    const validationError = validateClientForm(form);

    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = {
      name: form.name.trim(),
      company: form.company.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      address: form.address.trim()
    };

    try {
      setSaving(true);

      if (editingId) {
        await apiFetch(`/clients/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });

        setMessage("Client updated successfully.");
      } else {
        await apiFetch("/clients", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        setMessage("Client added successfully.");
      }

      resetForm();
      await loadClients(search);
    } catch (err) {
      setError(
        err.message || "Unable to save client."
      );
    } finally {
      setSaving(false);
    }
  }

  /* DELETE CLIENT */

  async function handleDelete(clientId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this client?"
    );

    if (!confirmed) {
      return;
    }

    setMessage("");
    setError("");

    try {
      await apiFetch(`/clients/${clientId}`, {
        method: "DELETE"
      });

      setMessage("Client deleted successfully.");

      if (editingId === clientId) {
        resetForm();
      }

      await loadClients(search);
    } catch (err) {
      setError(
        err.message || "Unable to delete client."
      );
    }
  }

  /* CLEAR SEARCH */

  function clearSearch() {
    setSearch("");
    setMessage("");
    setError("");
  }

  return (
    <div className="employees-page">

      {/* PAGE NAVIGATION */}

      <nav
        aria-label="Main navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "24px"
        }}
      >
        <Link
          to="/dashboard"
          style={navigationLinkStyle}
        >
          ◈ Dashboard
        </Link>

        {user?.role === "ADMIN" && (
          <Link
            to="/employees"
            style={navigationLinkStyle}
          >
            ◎ Employees
          </Link>
        )}

        <span
          style={activeNavigationStyle}
          aria-current="page"
        >
          ▣ Clients
        </span>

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

      {/* HEADER */}

      <div className="employees-header">

        <div>
          <p className="employees-label">
            Business Management
          </p>

          <h1>Clients</h1>

          <p className="employees-description">
            Manage clients within your organization.
          </p>
        </div>

        <div className="employee-count">
          {clients.length}

          <span>
            {search.trim()
              ? "matching clients"
              : "clients"}
          </span>
        </div>

      </div>

      {/* SUCCESS MESSAGE */}

      {message && (
        <div
          className="employee-success"
          role="status"
          aria-live="polite"
        >
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div
          className="employee-error"
          role="alert"
        >
          {error}
        </div>
      )}

      <div className="employee-grid">

        {/* CLIENT FORM */}

        <section className="employee-form-card">

          <div className="employee-card-title">

            <h2>
              {editingId ? "Edit Client" : "Add Client"}
            </h2>

            <p>
              {editingId
                ? "Update client information."
                : "Create a new client record."}
            </p>

          </div>

          <form onSubmit={handleSubmit}>

            <label htmlFor="client-name">
              Contact Name
            </label>

            <input
              id="client-name"
              type="text"
              name="name"
              placeholder="Rahul Sharma"
              value={form.name}
              onChange={handleChange}
              maxLength={100}
              autoComplete="name"
              required
            />

            <label htmlFor="client-company">
              Company
            </label>

            <input
              id="client-company"
              type="text"
              name="company"
              placeholder="Apple Technologies"
              value={form.company}
              onChange={handleChange}
              maxLength={150}
              required
            />

            <label htmlFor="client-email">
              Email Address
            </label>

            <input
              id="client-email"
              type="email"
              name="email"
              placeholder="rahul@company.com"
              value={form.email}
              onChange={handleChange}
              maxLength={254}
              autoComplete="email"
              required
            />

            <label htmlFor="client-phone">
              Phone
            </label>

            <input
              id="client-phone"
              type="tel"
              name="phone"
              placeholder="+91 9876543210"
              value={form.phone}
              onChange={handleChange}
              maxLength={25}
              autoComplete="tel"
            />

            <label htmlFor="client-address">
              Address
            </label>

            <input
              id="client-address"
              type="text"
              name="address"
              placeholder="Pune, Maharashtra"
              value={form.address}
              onChange={handleChange}
              maxLength={250}
              autoComplete="street-address"
            />

            <button
              type="submit"
              className="employee-primary-button"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update Client"
                : "Add Client"}
            </button>

            {editingId && (
              <button
                type="button"
                className="employee-cancel-button"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel Edit
              </button>
            )}

          </form>

        </section>

        {/* CLIENT DIRECTORY */}

        <section className="employee-list-card">

          <div className="employee-card-title">

            <h2>Client Directory</h2>

            <p>
              Search and manage clients belonging to your organization.
            </p>

          </div>

          {/* SEARCH BAR */}

          <div className="client-search-bar">

            <div className="client-search-field">

              <span
                className="client-search-icon"
                aria-hidden="true"
              >
                &#9906;
              </span>

              <input
                type="search"
                className="client-search-input"
                placeholder="Search by name, company or email..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setMessage("");
                  setError("");
                }}
                aria-label="Search clients by name, company or email"
              />

            </div>

            {search && (
              <button
                type="button"
                className="client-search-clear"
                onClick={clearSearch}
              >
                Clear
              </button>
            )}

          </div>

          {/* CLIENT RESULTS */}

          {loading ? (

            <div className="employee-empty">
              Loading clients...
            </div>

          ) : clients.length === 0 ? (

            <div className="employee-empty">

              <strong>
                {search.trim()
                  ? "No matching clients"
                  : "No clients yet"}
              </strong>

              <p>
                {search.trim()
                  ? "Try another name, company or email address."
                  : "Add your first client using the form."}
              </p>

              {search.trim() && (
                <button
                  type="button"
                  className="client-search-clear"
                  onClick={clearSearch}
                >
                  Clear Search
                </button>
              )}

            </div>

          ) : (

            <div className="employee-table-wrapper">

              <table className="employee-table">

                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Company</th>
                    <th>Email</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {clients.map((client) => (
                    <tr key={client.id}>

                      <td>
                        <strong>
                          {client.name}
                        </strong>
                      </td>

                      <td>
                        {client.company}
                      </td>

                      <td>
                        {client.email}
                      </td>

                      <td>
                        <div className="employee-actions">

                          <button
                            type="button"
                            className="edit-button"
                            onClick={() => startEdit(client)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="delete-button"
                            onClick={() => handleDelete(client.id)}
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
