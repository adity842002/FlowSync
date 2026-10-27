import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",

        body: JSON.stringify({
          email,
          password
        })
      });

      localStorage.setItem(
        "flowsync_token",
        data.token
      );

      localStorage.setItem(
        "flowsync_user",
        JSON.stringify(data.user)
      );

      navigate("/dashboard");
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">

      <div className="auth-layout">

        <section className="auth-showcase">

          <div className="brand-logo">
            F
          </div>

          <h1>
            FlowSync
          </h1>

          <p>
            Your centralized workspace for managing
            business operations through one secure platform.
          </p>

          <div className="auth-features">

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Secure JWT authentication
            </div>

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Organization-based workspace
            </div>

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              PostgreSQL-powered data
            </div>

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Role-based architecture
            </div>

          </div>

        </section>

        <section className="auth-form-area">

          <div className="auth-card">

            <h2>
              Welcome back
            </h2>

            <p className="auth-subtitle">
              Sign in to access your FlowSync workspace.
            </p>

            {error && (
              <div className="error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>

              <label>
                Email Address
              </label>

              <input
                type="email"
                placeholder="admin@company.com"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                required
              />

              <label>
  Password
</label>

<div className="password-field">

  <input
    type={
      showPassword
        ? "text"
        : "password"
    }
    placeholder="Enter your password"
    value={password}
    onChange={(event) =>
      setPassword(event.target.value)
    }
    required
  />

  <button
    type="button"
    className="password-toggle"
    onClick={() =>
      setShowPassword(!showPassword)
    }
  >
    {showPassword ? "Hide" : "Show"}
  </button>

</div>

              <button
                className="primary-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Signing in..."
                  : "Sign in to FlowSync"}
              </button>

            </form>

            <p className="switch">
              New organization?

              <Link to="/register">
                Create workspace
              </Link>
            </p>

          </div>

        </section>

      </div>

    </div>
  );
}