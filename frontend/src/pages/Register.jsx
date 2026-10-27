import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    organizationName: "",
    name: "",
    email: "",
    password: "",
    confirmPassword: ""
  });
const [showPassword, setShowPassword] = useState(false);
const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify(form)
      });

      navigate("/login");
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
            A centralized business management platform
            designed to keep organizational information,
            people and workflows connected.
          </p>

          <div className="auth-features">

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Centralized organization workspace
            </div>

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Secure admin authentication
            </div>

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Structured business data
            </div>

            <div className="auth-feature">
              <span className="auth-feature-dot"></span>
              Scalable platform architecture
            </div>

          </div>

        </section>

        <section className="auth-form-area">

          <div className="auth-card">

            <h2>
              Create workspace
            </h2>

            <p className="auth-subtitle">
              Register your organization and create
              the first administrator account.
            </p>

            {error && (
              <div className="error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>

              <label>
                Organization Name
              </label>

              <input
                type="text"
                name="organizationName"
                placeholder="ABC Technologies"
                value={form.organizationName}
                onChange={handleChange}
                required
              />

              <label>
                Admin Name
              </label>

              <input
                type="text"
                name="name"
                placeholder="Aditya Singh"
                value={form.name}
                onChange={handleChange}
                required
              />

              <label>
                Email Address
              </label>

              <input
                type="email"
                name="email"
                placeholder="admin@company.com"
                value={form.email}
                onChange={handleChange}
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
    name="password"
    placeholder="Minimum 6 characters"
    value={form.password}
    onChange={handleChange}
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

              <label>
  Confirm Password
</label>

<div className="password-field">

  <input
    type={
      showConfirmPassword
        ? "text"
        : "password"
    }
    name="confirmPassword"
    placeholder="Repeat your password"
    value={form.confirmPassword}
    onChange={handleChange}
    required
  />

  <button
    type="button"
    className="password-toggle"
    onClick={() =>
      setShowConfirmPassword(
        !showConfirmPassword
      )
    }
  >
    {showConfirmPassword
      ? "Hide"
      : "Show"}
  </button>

</div>

              <button
                className="primary-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Creating workspace..."
                  : "Create workspace"}
              </button>

            </form>

            <p className="switch">
              Already have an account?

              <Link to="/login">
                Sign in
              </Link>
            </p>

          </div>

        </section>

      </div>

    </div>
  );
}