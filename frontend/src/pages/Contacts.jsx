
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
import "./ContactsSearch.css";

/* VALIDATE CONTACT FORM */

function validateContactForm(form) {
  const name = form.name.trim();
  const email = form.email.trim();
  const phone = form.phone.trim();
  const designation = form.designation.trim();

  if (!name) {
    return "Contact name is required.";
  }

  if (name.length > 100) {
    return "Contact name cannot exceed 100 characters.";
  }

  if (!email) {
    return "Email is required.";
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

  if (designation.length > 100) {
    return "Designation cannot exceed 100 characters.";
  }

  if (!form.clientId) {
    return "Please select a client.";
  }

  return "";
}

/* CONTACTS PAGE */

export default function Contacts() {
  const navigate = useNavigate();

  const [contacts, setContacts] = useState([]);
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    designation: "",
    clientId: ""
  });

  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  let user = null;

  try {
    user = JSON.parse(
      localStorage.getItem("flowsync_user") || "null"
    );
  } catch {
    user = null;
  }

  /* LOAD CONTACTS WITH SEARCH */

  const loadContacts = useCallback(
    async (searchTerm = "") => {
      try {
        setLoading(true);
        setError("");

        const term = searchTerm.trim();

        const query = term
          ? `?search=${encodeURIComponent(term)}`
          : "";

        const data = await apiFetch(`/contacts${query}`);

        setContacts(data.contacts || []);
      } catch (err) {
        console.error(err);

        setError(
          err.message || "Failed to load contacts."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  /* LOAD CLIENTS */

  useEffect(() => {
    async function loadClients() {
      try {
        const data = await apiFetch("/clients");

        setClients(data.clients || []);
      } catch (err) {
        console.error(err);

        setError(
          err.message || "Failed to load clients."
        );
      }
    }

    loadClients();
  }, []);

  /* AUTOMATIC SEARCH */

  useEffect(() => {
    const timer = setTimeout(() => {
      loadContacts(search);
    }, 300);

    return () => clearTimeout(timer);
  }, [search, loadContacts]);

  /* HANDLE FORM INPUT */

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
      name: "",
      email: "",
      phone: "",
      designation: "",
      clientId: ""
    });

    setEditingId(null);
    setError("");
  }

  /* EDIT CONTACT */

  function startEdit(contact) {
    setForm({
      name: contact.name || "",
      email: contact.email || "",
      phone: contact.phone || "",
      designation: contact.designation || "",
      clientId: contact.clientId || ""
    });

    setEditingId(contact.id);

    setError("");
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  /* CREATE OR UPDATE CONTACT */

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const validationError = validateContactForm(form);

    if (validationError) {
      setError(validationError);
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      designation: form.designation.trim() || null,
      clientId: form.clientId
    };

    try {
      setSaving(true);

      if (editingId) {
        await apiFetch(`/contacts/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });

        setMessage("Contact updated successfully.");
      } else {
        await apiFetch("/contacts", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        setMessage("Contact added successfully.");
      }

      resetForm();

      await loadContacts(search);
    } catch (err) {
      console.error(err);

      setError(
        err.message || "Failed to save contact."
      );
    } finally {
      setSaving(false);
    }
  }

  /* DELETE CONTACT */

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this contact?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await apiFetch(`/contacts/${id}`, {
        method: "DELETE"
      });

      setMessage("Contact deleted successfully.");

      if (editingId === id) {
        resetForm();
      }

      await loadContacts(search);
    } catch (err) {
      console.error(err);

      setError(
        err.message || "Failed to delete contact."
      );
    }
  }

  /* GET CLIENT NAME */

  function getClientName(clientId) {
    const client = clients.find(
      (item) => item.id === clientId
    );

    if (!client) {
      return "Unknown Client";
    }

    return `${client.name} • ${client.company}`;
  }

  /* CLEAR SEARCH */

  function clearSearch() {
    setSearch("");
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

  return (
    <div className="dashboard contacts-page">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="sidebar-brand">

          <div className="sidebar-logo">
            F
          </div>

          <div>
            <h2>FlowSync</h2>
            <span>Business Platform</span>
          </div>

        </div>

        <div className="nav-heading">
          Workspace
        </div>

        {/* NAVIGATION */}

        <div className="nav-list">

          <Link
            to="/dashboard"
            className="nav-item"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◈</span>
              <span>Dashboard</span>
            </div>
          </Link>

          {user?.role === "ADMIN" && (
            <Link
              to="/employees"
              className="nav-item"
              style={{ textDecoration: "none" }}
            >
              <div className="nav-main">
                <span>◎</span>
                <span>Employees</span>
              </div>
            </Link>
          )}

          <Link
            to="/clients"
            className="nav-item"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>▣</span>
              <span>Clients</span>
            </div>
          </Link>

          <Link
            to="/contacts"
            className="nav-item active"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◇</span>
              <span>Contacts</span>
            </div>
          </Link>

          <Link
            to="/sales"
            className="nav-item"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◆</span>
              <span>Sales</span>
            </div>
          </Link>

          <Link
            to="/activities"
            className="nav-item"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◷</span>
              <span>Activities</span>
            </div>
          </Link>

          <Link
            to="/analytics"
            className="nav-item"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◉</span>
              <span>Analytics</span>
            </div>
          </Link>

        </div>

        {/* SIDEBAR USER */}

        <div className="sidebar-user">

          <div className="sidebar-user-label">
            Signed in as
          </div>

          <div className="sidebar-user-email">
            {user?.email || ""}
          </div>

          <button
            className="logout-button"
            onClick={logout}
          >
            Logout
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <section className="dashboard-main">

        <header className="topbar">

          <div className="topbar-title">
            <h1>Contacts</h1>

            <p>
              Manage people and contacts linked to your clients
            </p>
          </div>

        </header>

        <main className="dashboard-content contacts-content">

          {/* FEEDBACK */}

          {message && (
            <div
              className="contacts-success"
              role="status"
              aria-live="polite"
            >
              {message}
            </div>
          )}

          {error && (
            <div
              className="contacts-error"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* PAGE INTRO */}

          <section className="contacts-hero">

            <div>

              <div className="contacts-eyebrow">
                CONTACT MANAGEMENT
              </div>

              <h2>
                {editingId
                  ? "Edit Contact"
                  : "Manage Contacts"}
              </h2>

              <p>
                Add, search and manage the people associated
                with your organization's clients.
              </p>

            </div>

            <div className="contacts-count-card">

              <span>
                {search.trim()
                  ? "Matching Contacts"
                  : "Total Contacts"}
              </span>

              <strong>
                {contacts.length}
              </strong>

            </div>

          </section>

          {/* CONTACT FORM */}

          <section className="contacts-form-card">

            <div className="contacts-section-title">

              <div>
                <h3>
                  {editingId
                    ? "Update Contact"
                    : "Add Contact"}
                </h3>

                <p>
                  Enter the contact information below.
                </p>
              </div>

              {editingId && (
                <button
                  type="button"
                  className="contacts-cancel-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

            </div>

            <form
              className="contacts-form"
              onSubmit={handleSubmit}
            >

              <div className="contacts-form-grid">

                {/* CONTACT NAME */}

                <div className="contacts-field">

                  <label htmlFor="contact-name">
                    Contact Name
                  </label>

                  <input
                    id="contact-name"
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Enter contact name"
                    maxLength={100}
                    autoComplete="name"
                    required
                  />

                </div>

                {/* EMAIL */}

                <div className="contacts-field">

                  <label htmlFor="contact-email">
                    Email
                  </label>

                  <input
                    id="contact-email"
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="Enter contact email"
                    maxLength={254}
                    autoComplete="email"
                    required
                  />

                </div>

                {/* PHONE */}

                <div className="contacts-field">

                  <label htmlFor="contact-phone">
                    Phone
                  </label>

                  <input
                    id="contact-phone"
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="Enter phone number"
                    maxLength={25}
                    autoComplete="tel"
                  />

                </div>

                {/* DESIGNATION */}

                <div className="contacts-field">

                  <label htmlFor="contact-designation">
                    Designation
                  </label>

                  <input
                    id="contact-designation"
                    type="text"
                    name="designation"
                    value={form.designation}
                    onChange={handleChange}
                    placeholder="Manager, HR, Director..."
                    maxLength={100}
                  />

                </div>

                {/* CLIENT */}

                <div className="contacts-field contacts-field-full">

                  <label htmlFor="contact-client">
                    Client
                  </label>

                  <select
                    id="contact-client"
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
                    <p className="contacts-form-note">
                      Add a client before creating a contact.
                    </p>
                  )}

                </div>

              </div>

              {/* FORM ACTIONS */}

              <div className="contacts-form-actions">

                <button
                  type="submit"
                  className="contacts-primary-button"
                  disabled={saving || clients.length === 0}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Contact"
                    : "Add Contact"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    className="contacts-secondary-button"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Clear
                  </button>
                )}

              </div>

            </form>

          </section>

          {/* CONTACT DIRECTORY */}

          <section className="contacts-list-card">

            <div className="contacts-list-header">

              <div>

                <div className="contacts-eyebrow">
                  DIRECTORY
                </div>

                <h3>
                  All Contacts
                </h3>

                <p>
                  Search contacts by name, email or designation.
                </p>

              </div>

              <div className="contacts-list-badge">
                {contacts.length}{" "}
                {contacts.length === 1
                  ? "Contact"
                  : "Contacts"}
              </div>

            </div>

            {/* SEARCH */}

            <div className="contacts-search-bar">

              <div className="contacts-search-field">

                <span
                  className="contacts-search-icon"
                  aria-hidden="true"
                >
                  &#9906;
                </span>

                <input
                  type="search"
                  className="contacts-search-input"
                  placeholder="Search by name, email or designation..."
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setMessage("");
                    setError("");
                  }}
                  aria-label="Search contacts by name, email or designation"
                />

              </div>

              {search && (
                <button
                  type="button"
                  className="contacts-search-clear"
                  onClick={clearSearch}
                >
                  Clear
                </button>
              )}

            </div>

            {/* LOADING STATE */}

            {loading ? (

              <div className="contacts-empty">

                <div className="contacts-empty-icon">
                  ◌
                </div>

                <h4>
                  Loading contacts
                </h4>

                <p>
                  Please wait while your contacts are loaded.
                </p>

              </div>

            ) : contacts.length === 0 ? (

              <div className="contacts-empty">

                <div className="contacts-empty-icon">
                  ◇
                </div>

                <h4>
                  {search.trim()
                    ? "No matching contacts"
                    : "No contacts yet"}
                </h4>

                <p>
                  {search.trim()
                    ? "Try another name, email or designation."
                    : "Add your first contact using the form above."}
                </p>

                {search.trim() && (
                  <button
                    type="button"
                    className="contacts-search-clear"
                    onClick={clearSearch}
                  >
                    Clear Search
                  </button>
                )}

              </div>

            ) : (

              <div className="contacts-table-wrapper">

                <table className="contacts-table">

                  <thead>
                    <tr>
                      <th>Contact</th>
                      <th>Client</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Designation</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {contacts.map((contact) => (

                      <tr key={contact.id}>

                        <td>

                          <div className="contact-person">

                            <div className="contact-avatar">
                              {contact.name
                                ? contact.name.charAt(0).toUpperCase()
                                : "C"}
                            </div>

                            <div>
                              <strong>
                                {contact.name}
                              </strong>

                              <span>
                                Contact
                              </span>
                            </div>

                          </div>

                        </td>

                        <td>
                          <span className="contact-client">
                            {getClientName(contact.clientId)}
                          </span>
                        </td>

                        <td>
                          <span className="contact-email">
                            {contact.email}
                          </span>
                        </td>

                        <td>
                          {contact.phone || "—"}
                        </td>

                        <td>
                          <span className="contact-role">
                            {contact.designation || "—"}
                          </span>
                        </td>

                        <td>

                          <div className="contact-actions">

                            <button
                              type="button"
                              className="contact-edit-button"
                              onClick={() => startEdit(contact)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="contact-delete-button"
                              onClick={() => handleDelete(contact.id)}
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

        </main>

      </section>

    </div>
  );
}
