import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);

  useEffect(() => {
    async function loadUser() {
      try {
        const data = await apiFetch("/auth/me");
        setUser(data.user);
      } catch (error) {
        console.error(error);

        localStorage.removeItem("flowsync_token");
        localStorage.removeItem("flowsync_user");

        navigate("/login", { replace: true });
      }
    }

    loadUser();
  }, [navigate]);

  function logout() {
    localStorage.removeItem("flowsync_token");
    localStorage.removeItem("flowsync_user");

    navigate("/login", { replace: true });
  }

  return (
    <div className="dashboard">

      {/* SIDEBAR */}

      <aside className="sidebar">

        {/* LOGO */}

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

          {/* DASHBOARD */}

          <Link
            to="/dashboard"
            className="nav-item active"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◈</span>
              <span>Dashboard</span>
            </div>
          </Link>

          {/* EMPLOYEES */}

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

          {/* CLIENTS */}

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

          {/* CONTACTS */}

          <Link
            to="/contacts"
            className="nav-item"
            style={{ textDecoration: "none" }}
          >
            <div className="nav-main">
              <span>◇</span>
              <span>Contacts</span>
            </div>
          </Link>

          {/* SALES */}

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

          {/* ACTIVITIES */}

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

          {/* ANALYTICS */}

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

        {/* SIGNED-IN USER */}

        <div className="sidebar-user">
          <div className="sidebar-user-label">
            Signed in as
          </div>

          <div className="sidebar-user-email">
            {user?.email}
          </div>
        </div>

      </aside>

      {/* MAIN SECTION */}

      <section className="dashboard-main">

        {/* TOP BAR */}

        <header className="topbar">

          <div className="topbar-title">
            <h1>Dashboard</h1>

            <p>
              Your FlowSync workspace
            </p>
          </div>

          <button
            className="logout-button"
            onClick={logout}
          >
            Logout
          </button>

        </header>

        {/* DASHBOARD CONTENT */}

        <main className="dashboard-content">

          {/* WELCOME PANEL */}

          <section className="welcome-panel">

            <div className="welcome-label">
              Organization Workspace
            </div>

            <h2>
              Welcome back, {user?.name}
            </h2>

            <p>
              You are signed in to{" "}
              <strong>
                {user?.organization?.name}
              </strong>{" "}
              as an{" "}
              <strong>
                {user?.role}
              </strong>.
            </p>

            <div className="organization-badge">
              ●{" "}
              {user?.role === "ADMIN"
                ? "ADMINISTRATOR ACCOUNT"
                : "EMPLOYEE ACCOUNT"}
            </div>

          </section>

          {/* INFORMATION CARDS */}

          <section className="dashboard-cards">

            {/* ORGANIZATION */}

            <div className="info-card">

              <div className="info-icon">
                ◉
              </div>

              <h3>Organization</h3>

              <strong>
                {user?.organization?.name}
              </strong>

              <small>
                Active workspace
              </small>

            </div>

            {/* ACCOUNT ROLE */}

            <div className="info-card">

              <div className="info-icon">
                ◎
              </div>

              <h3>Account Role</h3>

              <strong>
                {user?.role}
              </strong>

              <small>
                Current access level
              </small>

            </div>

            {/* AUTHENTICATION */}

            <div className="info-card">

              <div className="info-icon">
                ✓
              </div>

              <h3>Authentication</h3>

              <strong>
                Active
              </strong>

              <small>
                JWT session verified
              </small>

            </div>

          </section>

          {/* MANAGEMENT CARDS */}

          <section className="dashboard-cards">

            {/* EMPLOYEES */}

            {user?.role === "ADMIN" && (
              <Link
                to="/employees"
                className="info-card"
                style={{
                  textDecoration: "none",
                  display: "block"
                }}
              >
                <div className="info-icon">
                  ◎
                </div>

                <h3>Employees</h3>

                <strong>
                  Manage Employees
                </strong>

                <small>
                  Add, edit and manage employees
                </small>
              </Link>
            )}

            {/* CLIENTS */}

            <Link
              to="/clients"
              className="info-card"
              style={{
                textDecoration: "none",
                display: "block"
              }}
            >
              <div className="info-icon">
                ▣
              </div>

              <h3>Clients</h3>

              <strong>
                Manage Clients
              </strong>

              <small>
                Add, edit and manage clients
              </small>
            </Link>

            {/* SALES */}

            <Link
              to="/sales"
              className="info-card"
              style={{
                textDecoration: "none",
                display: "block"
              }}
            >
              <div className="info-icon">
                ◆
              </div>

              <h3>Sales</h3>

              <strong>
                Sales Management
              </strong>

              <small>
                Sales opportunities and pipeline
              </small>
            </Link>

            {/* CONTACTS */}

            <Link
              to="/contacts"
              className="info-card"
              style={{
                textDecoration: "none",
                display: "block"
              }}
            >
              <div className="info-icon">
                ◇
              </div>

              <h3>Contacts</h3>

              <strong>
                Manage Contacts
              </strong>

              <small>
                Manage client contact information
              </small>
            </Link>

            {/* ACTIVITIES */}

            <Link
              to="/activities"
              className="info-card"
              style={{
                textDecoration: "none",
                display: "block"
              }}
            >
              <div className="info-icon">
                ◷
              </div>

              <h3>Activities</h3>

              <strong>
                Activity History
              </strong>

              <small>
                View recorded workspace activities
              </small>
            </Link>

            {/* ANALYTICS */}

            <Link
              to="/analytics"
              className="info-card"
              style={{
                textDecoration: "none",
                display: "block"
              }}
            >
              <div className="info-icon">
                ◉
              </div>

              <h3>Analytics</h3>

              <strong>
                View Analytics
              </strong>

              <small>
                Deal statistics, charts and performance
              </small>
            </Link>

          </section>

        </main>

      </section>

    </div>
  );
}