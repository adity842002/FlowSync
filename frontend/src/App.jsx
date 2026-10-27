import {
  Navigate,
  Route,
  Routes
} from "react-router-dom";

import "./Responsive.css";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import Clients from "./pages/Clients";
import Contacts from "./pages/Contacts";
import Sales from "./pages/Sales";
import Activities from "./pages/Activities";
import Analytics from "./pages/Analytics";

/* GET SAVED USER SAFELY */

function getStoredUser() {
  try {
    return JSON.parse(
      localStorage.getItem("flowsync_user") || "null"
    );
  } catch {
    return null;
  }
}

/* PROTECT LOGIN-REQUIRED PAGES */

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("flowsync_token");

  if (!token) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return children;
}

/* ADMIN-ONLY ROUTE */

function AdminRoute({ children }) {
  const token = localStorage.getItem("flowsync_token");
  const user = getStoredUser();

  if (!token) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  if (user?.role !== "ADMIN") {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  return children;
}

/* APPLICATION ROUTES */

export default function App() {
  return (
    <Routes>

      {/* DEFAULT ROUTE */}

      <Route
        path="/"
        element={
          <Navigate
            to="/login"
            replace
          />
        }
      />

      {/* AUTHENTICATION */}

      <Route
        path="/register"
        element={<Register />}
      />

      <Route
        path="/login"
        element={<Login />}
      />

      {/* DASHBOARD */}

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />

      {/* ADMIN-ONLY EMPLOYEE MANAGEMENT */}

      <Route
        path="/employees"
        element={
          <AdminRoute>
            <Employees />
          </AdminRoute>
        }
      />

      {/* CLIENTS */}

      <Route
        path="/clients"
        element={
          <ProtectedRoute>
            <Clients />
          </ProtectedRoute>
        }
      />

      {/* CONTACTS */}

      <Route
        path="/contacts"
        element={
          <ProtectedRoute>
            <Contacts />
          </ProtectedRoute>
        }
      />

      {/* SALES */}

      <Route
        path="/sales"
        element={
          <ProtectedRoute>
            <Sales />
          </ProtectedRoute>
        }
      />

      {/* ACTIVITIES */}

      <Route
        path="/activities"
        element={
          <ProtectedRoute>
            <Activities />
          </ProtectedRoute>
        }
      />

      {/* ANALYTICS */}

      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <Analytics />
          </ProtectedRoute>
        }
      />

      {/* UNKNOWN ROUTES */}

      <Route
        path="*"
        element={
          <Navigate
            to="/dashboard"
            replace
          />
        }
      />

    </Routes>
  );
}