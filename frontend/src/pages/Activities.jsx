
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";
import "./Activities.css";

export default function Activities() {
  const navigate = useNavigate();

  const [activities, setActivities] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadActivities() {
      try {
        setLoading(true);
        setError("");

        const [activityData, userData] = await Promise.all([
          apiFetch("/activities"),
          apiFetch("/auth/me")
        ]);

        setActivities(activityData.activities || []);
        setUser(userData.user);
      } catch (error) {
        console.error(error);

        localStorage.removeItem("flowsync_token");
        localStorage.removeItem("flowsync_user");

        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    }

    loadActivities();
  }, [navigate]);

  function logout() {
    localStorage.removeItem("flowsync_token");
    localStorage.removeItem("flowsync_user");

    navigate("/login", { replace: true });
  }

  function formatDate(dateString) {
    if (!dateString) {
      return "Unknown date";
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
      return "Unknown date";
    }

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  function getActionLabel(action) {
    switch (action) {
      case "CREATE":
        return "Created";

      case "UPDATE":
        return "Updated";

      case "DELETE":
        return "Deleted";

      case "STAGE_UPDATE":
        return "Stage Updated";

      case "LOGIN":
        return "Logged In";

      default:
        return action;
    }
  }

  function getEntityLabel(entityType) {
    switch (entityType) {
      case "ORGANIZATION":
        return "Organization";

      case "USER":
        return "User";

      case "EMPLOYEE":
        return "Employee";

      case "CLIENT":
        return "Client";

      case "CONTACT":
        return "Contact";

      case "DEAL":
        return "Sales Opportunity";

      default:
        return entityType;
    }
  }

  function getActivityIcon(action) {
    switch (action) {
      case "CREATE":
        return "+";

      case "UPDATE":
        return "✎";

      case "DELETE":
        return "×";

      case "STAGE_UPDATE":
        return "→";

      case "LOGIN":
        return "↗";

      default:
        return "•";
    }
  }

  return (
    <div className="activities-page">

      {/* SIDEBAR */}

      <aside className="activities-sidebar">

        {/* BRAND */}

        <div className="activities-brand">

          <div className="activities-logo">
            F
          </div>

          <div>
            <h2>FlowSync</h2>
            <p>Business Management</p>
          </div>

        </div>

        {/* NAVIGATION */}

        <nav className="activities-nav">

          <Link to="/dashboard">
            <span>⌂</span>
            Dashboard
          </Link>

          {user?.role === "ADMIN" && (
            <Link to="/employees">
              <span>♙</span>
              Employees
            </Link>
          )}

          <Link to="/clients">
            <span>▣</span>
            Clients
          </Link>

          <Link to="/contacts">
            <span>◉</span>
            Contacts
          </Link>

          <Link to="/sales">
            <span>◈</span>
            Sales
          </Link>

          <Link
            to="/activities"
            className="activities-active"
          >
            <span>◷</span>
            Activities
          </Link>

          {/* ANALYTICS */}

          <Link to="/analytics">
            <span>▥</span>
            Analytics
          </Link>

        </nav>

        {/* SIDEBAR BOTTOM */}

        <div className="activities-sidebar-bottom">

          <div className="activities-user-box">

            <div className="activities-avatar">
              {user?.name
                ? user.name.charAt(0).toUpperCase()
                : "U"}
            </div>

            <div className="activities-user-details">

              <strong>
                {user?.name || "User"}
              </strong>

              <span>
                {user?.role || "USER"}
              </span>

            </div>

          </div>

          <button
            className="activities-logout"
            onClick={logout}
          >
            <span>↪</span>
            Logout
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="activities-main">

        {/* PAGE HEADER */}

        <header className="activities-header">

          <div>
            <p className="activities-eyebrow">
              ORGANIZATION ACTIVITY
            </p>

            <h1>
              Activity Tracking
            </h1>

            <p className="activities-subtitle">
              Monitor recent actions and changes made in FlowSync.
            </p>
          </div>

          <div className="activities-header-user">

            <div className="activities-header-avatar">
              {user?.name
                ? user.name.charAt(0).toUpperCase()
                : "U"}
            </div>

            <div>
              <strong>
                {user?.name || "User"}
              </strong>

              <span>
                {user?.role || "USER"}
              </span>
            </div>

          </div>

        </header>

        {/* SUMMARY CARDS */}

        <section className="activities-summary">

          <div className="activity-summary-card">

            <div className="activity-summary-icon">
              ◷
            </div>

            <div>
              <span>Total Activities</span>

              <strong>
                {activities.length}
              </strong>
            </div>

          </div>

          <div className="activity-summary-card">

            <div className="activity-summary-icon">
              ✓
            </div>

            <div>
              <span>Latest Action</span>

              <strong>
                {activities.length > 0
                  ? getActionLabel(activities[0].action)
                  : "None"}
              </strong>
            </div>

          </div>

          <div className="activity-summary-card">

            <div className="activity-summary-icon">
              ◎
            </div>

            <div>
              <span>Access Level</span>

              <strong>
                {user?.role === "ADMIN"
                  ? "Organization"
                  : "Personal"}
              </strong>
            </div>

          </div>

        </section>

        {/* ACTIVITY HISTORY */}

        <section className="activities-card">

          <div className="activities-card-header">

            <div>
              <h2>
                Recent Activity
              </h2>

              <p>
                The latest actions performed in your account.
              </p>
            </div>

            <div className="activities-count">
              {activities.length} records
            </div>

          </div>

          {/* LOADING */}

          {loading && (
            <div className="activities-state">

              <div className="activities-loader"></div>

              <p>
                Loading activities...
              </p>

            </div>
          )}

          {/* ERROR */}

          {!loading && error && (
            <div className="activities-state activities-error">

              <h3>
                Unable to load activities
              </h3>

              <p>
                {error}
              </p>

            </div>
          )}

          {/* EMPTY STATE */}

          {!loading &&
            !error &&
            activities.length === 0 && (
              <div className="activities-state">

                <div className="activities-empty-icon">
                  ◷
                </div>

                <h3>
                  No activity yet
                </h3>

                <p>
                  Activity will appear here when users
                  create or update records.
                </p>

              </div>
            )}

          {/* ACTIVITY LIST */}

          {!loading &&
            !error &&
            activities.length > 0 && (
              <div className="activities-list">

                {activities.map((activity) => (

                  <div
                    key={activity.id}
                    className="activity-row"
                  >

                    {/* ACTION ICON */}

                    <div
                      className={`activity-action-icon activity-${(
                        activity.action || ""
                      ).toLowerCase()}`}
                    >
                      {getActivityIcon(activity.action)}
                    </div>

                    {/* ACTIVITY DETAILS */}

                    <div className="activity-row-content">

                      <div className="activity-row-top">

                        <div>
                          <h3>
                            {getActionLabel(activity.action)}{" "}
                            {getEntityLabel(activity.entityType)}
                          </h3>

                          <span className="activity-entity">
                            {getEntityLabel(activity.entityType)}
                          </span>
                        </div>

                        <span className="activity-time">
                          {formatDate(activity.createdAt)}
                        </span>

                      </div>

                      <p className="activity-description">
                        {activity.description}
                      </p>

                      {/* PERFORMED BY */}

                      {activity.user && (
                        <div className="activity-performed-by">

                          <div className="small-avatar">
                            {activity.user.name
                              ? activity.user.name
                                  .charAt(0)
                                  .toUpperCase()
                              : "U"}
                          </div>

                          <span>
                            By{" "}
                            <strong>
                              {activity.user.name}
                            </strong>
                          </span>

                        </div>
                      )}

                    </div>

                  </div>

                ))}

              </div>
            )}

        </section>

      </main>

    </div>
  );
}
