// Analytics.jsx

import {
  useEffect,
  useMemo,
  useState
} from "react";

import { Link } from "react-router-dom";

import { API_URL } from "../api";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import "./Analytics.css";

const DASHBOARD_API_URL = `${API_URL}/dashboard`;

const OUTCOME_COLORS = [
  "#34d399",
  "#fb7185",
  "#60a5fa"
];

const FUNNEL_STAGES = [
  { key: "LEAD", label: "Lead" },
  { key: "INTERESTED", label: "Interested" },
  { key: "MEETING", label: "Meeting" },
  { key: "PROPOSAL", label: "Proposal" },
  { key: "NEGOTIATION", label: "Negotiation" },
  { key: "WON", label: "Won" }
];

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);
}

function formatCompactCurrency(value) {
  const amount = Number(value) || 0;

  if (Math.abs(amount) >= 10000000) {
    return `₹${(amount / 10000000).toFixed(1)}Cr`;
  }

  if (Math.abs(amount) >= 100000) {
    return `₹${(amount / 100000).toFixed(1)}L`;
  }

  if (Math.abs(amount) >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }

  return `₹${amount.toFixed(0)}`;
}

function formatStage(stage) {
  return String(stage || "")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function MetricCard({ label, value, detail }) {
  return (
    <article className="analytics-metric-card">
      <span className="analytics-metric-label">
        {label}
      </span>

      <strong className="analytics-metric-value">
        {value}
      </strong>

      {detail ? (
        <small className="analytics-metric-detail">
          {detail}
        </small>
      ) : null}
    </article>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
  className = ""
}) {
  return (
    <section
      className={`analytics-chart-card ${className}`}
    >
      <div className="analytics-chart-heading">
        <div>
          <h2>{title}</h2>

          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>

      {children}
    </section>
  );
}

/* =====================================================
   SALES FUNNEL ANALYSIS
===================================================== */

function SalesFunnel({
  stageDistribution = [],
  totalDeals = 0,
  wonDeals = 0,
  lostDeals = 0
}) {
  const getCount = (stage) => {
    const item = stageDistribution.find(
      (entry) =>
        String(entry.stage || "").toUpperCase() === stage
    );

    return Number(item?.count) || 0;
  };

  const closedDeals = wonDeals + lostDeals;

  const winRate =
    closedDeals > 0
      ? (wonDeals / closedDeals) * 100
      : 0;

  const highestCount = Math.max(
    1,
    ...FUNNEL_STAGES.map((stage) =>
      getCount(stage.key)
    )
  );

  return (
    <section className="sales-funnel-card">
      <div className="sales-funnel-header">
        <div>
          <h2>Sales Funnel Analysis</h2>

          <p>
            Understand your current sales pipeline
            and deal outcomes.
          </p>
        </div>
      </div>

      <div className="sales-funnel-summary">
        <div className="funnel-summary-item">
          <span>Total Deals</span>
          <strong>{totalDeals}</strong>
        </div>

        <div className="funnel-summary-item">
          <span>Won Deals</span>
          <strong>{wonDeals}</strong>
        </div>

        <div className="funnel-summary-item">
          <span>Lost Deals</span>
          <strong>{lostDeals}</strong>
        </div>

        <div className="funnel-summary-item">
          <span>Win Rate</span>
          <strong>{winRate.toFixed(1)}%</strong>
        </div>
      </div>

      <div className="sales-funnel-content">
        <div className="funnel-stages">
          <h3>Pipeline Stages</h3>

          {FUNNEL_STAGES.map((stage) => {
            const count = getCount(stage.key);

            const percentage =
              totalDeals > 0
                ? (count / totalDeals) * 100
                : 0;

            const barWidth =
              (count / highestCount) * 100;

            return (
              <div
                className="funnel-stage-row"
                key={stage.key}
              >
                <div className="funnel-stage-top">
                  <span>{stage.label}</span>

                  <div className="funnel-stage-numbers">
                    <strong>{count}</strong>

                    <span>
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="funnel-bar-background">
                  <div
                    className="funnel-bar-fill"
                    style={{
                      width: `${barWidth}%`
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="funnel-outcomes">
          <h3>Deal Outcomes</h3>

          <div className="funnel-outcome-row">
            <div>
              <span className="outcome-dot won-dot" />
              <span>Won</span>
            </div>

            <strong>{wonDeals}</strong>
          </div>

          <div className="funnel-outcome-row">
            <div>
              <span className="outcome-dot lost-dot" />
              <span>Lost</span>
            </div>

            <strong>{lostDeals}</strong>
          </div>

          <div className="funnel-outcome-divider" />

          <div className="funnel-win-rate">
            <span>Closed Deals Win Rate</span>
            <strong>{winRate.toFixed(1)}%</strong>
          </div>

          <p className="funnel-note">
            Win rate is calculated from closed deals:
            won deals divided by won plus lost deals.
          </p>
        </div>
      </div>

      <p className="funnel-footer-note">
        Stage percentages show each stage's share of
        all current deals. They are not historical
        stage-to-stage conversion rates.
      </p>
    </section>
  );
}

/* =====================================================
   FEATURE 5: TOP CLIENTS AND OPPORTUNITIES
===================================================== */

function TopClientInsights({
  topClients = [],
  topOpportunities = []
}) {
  return (
    <section className="analytics-section">
      <div className="analytics-section-heading">
        <div>
          <h2>Top Clients & Opportunity Insights</h2>

          <p>
            Identify your most valuable clients and
            the highest-value deals currently in progress.
          </p>
        </div>
      </div>

      <div className="analytics-chart-grid analytics-insights-grid">

        {/* TOP CLIENTS */}

        <ChartCard
          title="Top Clients by Deal Value"
          subtitle="Clients ranked by the combined value of their deals"
        >
          <div className="analytics-insight-list">
            {topClients.length > 0 ? (
              topClients.map((client, index) => (
                <div
                  className="analytics-client-row"
                  key={client.id}
                >
                  <div className="analytics-insight-rank">
                    {index + 1}
                  </div>

                  <div className="analytics-insight-main">
                    <strong>
                      {client.name || "Unnamed Client"}
                    </strong>

                    {client.company ? (
                      <span className="analytics-insight-note">
                        {client.company}
                      </span>
                    ) : null}

                    <span className="analytics-insight-note">
                      {client.totalDeals || 0} total deals
                      {" · "}
                      {client.activeDeals || 0} active
                      {" · "}
                      {client.wonDeals || 0} won
                    </span>
                  </div>

                  <div className="analytics-insight-value">
                    {formatCurrency(client.totalDealValue)}

                    <span>
                      Total deal value
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="analytics-empty-chart">
                No client deal data available yet.
              </div>
            )}
          </div>
        </ChartCard>

        {/* HIGH-VALUE OPPORTUNITIES */}

        <ChartCard
          title="High-Value Opportunities"
          subtitle="Top active deals ranked by current opportunity value"
        >
          <div className="analytics-insight-list">
            {topOpportunities.length > 0 ? (
              topOpportunities.map((opportunity, index) => (
                <div
                  className="analytics-opportunity-row"
                  key={opportunity.id}
                >
                  <div className="analytics-insight-rank">
                    {index + 1}
                  </div>

                  <div className="analytics-insight-main">
                    <strong>
                      {opportunity.title || "Untitled Opportunity"}
                    </strong>

                    <span className="analytics-insight-note">
                      Client:{" "}
                      {opportunity.clientName || "Unknown Client"}
                    </span>

                    {opportunity.clientCompany ? (
                      <span className="analytics-insight-note">
                        {opportunity.clientCompany}
                      </span>
                    ) : null}

                    <span className="analytics-insight-note">
                      Owner:{" "}
                      {opportunity.employeeName || "Unknown"}
                    </span>

                    <span className="analytics-insight-note">
                      Expected close:{" "}
                      {opportunity.expectedClose
                        ? new Date(
                            opportunity.expectedClose
                          ).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric"
                          })
                        : "Not set"}
                    </span>

                    <span className="analytics-opportunity-stage">
                      {formatStage(opportunity.stage)}
                    </span>
                  </div>

                  <div className="analytics-insight-value">
                    {formatCurrency(opportunity.value)}

                    <span>
                      Opportunity value
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="analytics-empty-chart">
                No active opportunities available yet.
              </div>
            )}
          </div>
        </ChartCard>

      </div>

      <p className="analytics-data-note">
        Top clients are ranked by the combined current value
        of their deals. High-value opportunities include
        active deals only, excluding Won and Lost deals.
      </p>
    </section>
  );
}

/* =====================================================
   ANALYTICS PAGE
===================================================== */

export default function Analytics() {
  const [analytics, setAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadAnalytics() {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem(
          "flowsync_token"
        );

        if (!token) {
          throw new Error(
            "Your session has expired. Please log in again."
          );
        }

        const response = await fetch(DASHBOARD_API_URL, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message ||
              "Unable to load analytics."
          );
        }

        if (!cancelled) {
          setAnalytics(result);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError.message ||
              "Unable to load analytics."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadAnalytics();

    return () => {
      cancelled = true;
    };
  }, []);

  const overview = analytics?.overview || {};

  const isAdmin = analytics?.role === "ADMIN";

  const stageDistribution = Array.isArray(
    analytics?.stageDistribution
  )
    ? analytics.stageDistribution
    : [];

  const monthlyDealTrends = Array.isArray(
    analytics?.monthlyDealTrends
  )
    ? analytics.monthlyDealTrends
    : [];

  const employeePipeline = Array.isArray(
    analytics?.employeePipeline
  )
    ? analytics.employeePipeline
    : [];

  /* FEATURE 5: CLIENT AND OPPORTUNITY DATA */

  const topClients = Array.isArray(
    analytics?.topClients
  )
    ? analytics.topClients
    : [];

  const topOpportunities = Array.isArray(
    analytics?.topOpportunities
  )
    ? analytics.topOpportunities
    : [];

  /* FEATURE 6: SALES FORECAST DATA */

  const salesForecast = Array.isArray(
    analytics?.salesForecast
  )
    ? analytics.salesForecast
    : [];

  const totalDeals =
    Number(overview.totalDeals) || 0;

  const activeDeals =
    Number(overview.activeDeals) || 0;

  const wonDeals =
    Number(overview.wonDeals) || 0;

  const lostDeals =
    Number(overview.lostDeals) || 0;

  const closedDeals =
    wonDeals + lostDeals;

  const totalDealValue = useMemo(
    () =>
      stageDistribution.reduce(
        (total, item) =>
          total + (Number(item.value) || 0),
        0
      ),
    [stageDistribution]
  );

  const winRate =
    closedDeals > 0
      ? (wonDeals / closedDeals) * 100
      : 0;

  const averageDealValue =
    totalDeals > 0
      ? totalDealValue / totalDeals
      : 0;

  const lostDealValue =
    Number(
      stageDistribution.find(
        (item) => item.stage === "LOST"
      )?.value
    ) || 0;

  /* =====================================================
     FEATURE 4: EMPLOYEE PERFORMANCE CALCULATIONS
  ===================================================== */

  const employeePerformance = useMemo(() => {
    return employeePipeline
      .map((employee) => {
        const total =
          Number(employee.totalDeals) || 0;

        const active =
          Number(employee.activeDeals) || 0;

        const won =
          Number(employee.wonDeals) || 0;

        const lost =
          Number(employee.lostDeals) || 0;

        const closed = won + lost;

        const employeeWinRate =
          closed > 0
            ? (won / closed) * 100
            : 0;

        return {
          ...employee,

          totalDeals: total,
          activeDeals: active,
          wonDeals: won,
          lostDeals: lost,

          activePipelineValue:
            Number(employee.activePipelineValue) || 0,

          wonSalesValue:
            Number(employee.wonSalesValue) || 0,

          closedDeals: closed,
          winRate: employeeWinRate,

          name: employee.name || "Employee",
          email: employee.email || ""
        };
      })
      .sort(
        (a, b) =>
          b.wonSalesValue - a.wonSalesValue
      );
  }, [employeePipeline]);

  const employeesWithDeals = useMemo(
    () =>
      employeePerformance.filter(
        (employee) => employee.totalDeals > 0
      ),
    [employeePerformance]
  );

  const employeesWithClosedDeals = useMemo(
    () =>
      employeePerformance.filter(
        (employee) => employee.closedDeals > 0
      ),
    [employeePerformance]
  );

  const teamWonDeals = employeePerformance.reduce(
    (total, employee) =>
      total + employee.wonDeals,
    0
  );

  const teamLostDeals = employeePerformance.reduce(
    (total, employee) =>
      total + employee.lostDeals,
    0
  );

  const teamClosedDeals =
    teamWonDeals + teamLostDeals;

  const teamWinRate =
    teamClosedDeals > 0
      ? (teamWonDeals / teamClosedDeals) * 100
      : 0;

  const teamWonSalesValue = employeePerformance.reduce(
    (total, employee) =>
      total + employee.wonSalesValue,
    0
  );

  const topPerformer =
    employeesWithDeals.length > 0
      ? employeesWithDeals[0]
      : null;

  /* =====================================================
     FEATURE 6: SALES FORECAST CALCULATIONS
  ===================================================== */

  const forecastPipelineValue = salesForecast.reduce(
    (total, month) =>
      total + (Number(month.pipelineValue) || 0),
    0
  );

  const forecastProjectedRevenue = salesForecast.reduce(
    (total, month) =>
      total + (Number(month.projectedRevenue) || 0),
    0
  );

  const forecastOpportunityCount = salesForecast.reduce(
    (total, month) =>
      total + (Number(month.expectedDeals) || 0),
    0
  );

  const outcomeData = [
    {
      name: "Won",
      value: wonDeals
    },
    {
      name: "Lost",
      value: lostDeals
    },
    {
      name: "Active",
      value: activeDeals
    }
  ];

  if (loading) {
    return (
      <main className="analytics-page">
        <div className="analytics-status-card">
          Loading analytics...
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="analytics-page">
        <div className="analytics-status-card analytics-error">
          <h2>Unable to load analytics</h2>

          <p>{error}</p>

          <button
            type="button"
            className="analytics-retry-button"
            onClick={() => window.location.reload()}
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const metricCards = [
    ...(isAdmin
      ? [
          {
            label: "Employees",
            value: Number(overview.employees) || 0,
            detail: "In your organization"
          },
          {
            label: "Clients",
            value: Number(overview.clients) || 0,
            detail: "Registered clients"
          },
          {
            label: "Contacts",
            value: Number(overview.contacts) || 0,
            detail: "Saved contacts"
          }
        ]
      : []),

    {
      label: "Total Deals",
      value: totalDeals,
      detail: "All opportunities"
    },
    {
      label: "Active Deals",
      value: activeDeals,
      detail: "Still in progress"
    },
    {
      label: "Won Deals",
      value: wonDeals,
      detail: "Successfully closed"
    },
    {
      label: "Lost Deals",
      value: lostDeals,
      detail: "Closed without a win"
    },
    {
      label: "Active Pipeline",
      value: formatCurrency(
        overview.activePipelineValue
      ),
      detail: "Value of active deals"
    },
    {
      label: "Won Sales Value",
      value: formatCurrency(
        overview.wonSalesValue
      ),
      detail: "Value of won deals"
    },
    {
      label: "Win Rate",
      value: `${winRate.toFixed(1)}%`,
      detail:
        `${wonDeals} won out of ${closedDeals} closed deals`
    },
    {
      label: "Average Deal Value",
      value: formatCurrency(averageDealValue),
      detail: "Across all opportunities"
    },
    {
      label: "Lost Deal Value",
      value: formatCurrency(lostDealValue),
      detail: "Value in the Lost stage"
    }
  ];

  /* =====================================================
     EXPORT ANALYTICS DATA TO CSV
  ===================================================== */

  function exportAnalyticsCSV() {
    const rows = [];

    function addRow(values) {
      rows.push(
        values
          .map((value) => {
            let text = String(value ?? "");

            if (/^[=+\-@\t\r]/.test(text)) {
              text = "'" + text;
            }

            return `"${text.replace(/"/g, '""')}"`;
          })
          .join(",")
      );
    }

    addRow([
      "Section",
      "Name",
      "Stage / Category",
      "Count",
      "Value",
      "Secondary Value",
      "Details",
      "Date"
    ]);

    /* KPI METRICS */

    metricCards.forEach((metric) => {
      addRow([
        "Overview",
        metric.label,
        "KPI",
        "",
        metric.value,
        "",
        metric.detail,
        ""
      ]);
    });

    /* SALES PIPELINE */

    stageDistribution.forEach((item) => {
      addRow([
        "Pipeline",
        formatStage(item.stage),
        item.stage,
        item.count,
        formatCurrency(item.value),
        "",
        "Deals in this stage",
        ""
      ]);
    });

    /* MONTHLY DEAL TRENDS */

    monthlyDealTrends.forEach((item) => {
      addRow([
        "Monthly Trends",
        item.month,
        "Deals Created",
        item.dealsCreated,
        formatCurrency(item.dealValue),
        "",
        "Current value of deals created in this month",
        item.monthKey || ""
      ]);
    });

    /* ADMIN-ONLY EMPLOYEE PERFORMANCE */

    if (isAdmin) {
      employeePerformance.forEach((employee) => {
        addRow([
          "Employee Performance",
          employee.name,
          "Employee",
          employee.totalDeals,
          formatCurrency(employee.activePipelineValue),
          formatCurrency(employee.wonSalesValue),
          `Email: ${employee.email}; Active: ${employee.activeDeals}; Won: ${employee.wonDeals}; Lost: ${employee.lostDeals}; Win Rate: ${employee.winRate.toFixed(1)}%`,
          ""
        ]);
      });

      /* TOP CLIENTS */

      topClients.forEach((client) => {
        addRow([
          "Top Clients",
          client.name,
          client.company || "",
          client.totalDeals,
          formatCurrency(client.totalDealValue),
          formatCurrency(client.activePipelineValue),
          `Active: ${client.activeDeals || 0}; Won: ${client.wonDeals || 0}; Lost: ${client.lostDeals || 0}`,
          ""
        ]);
      });

      /* HIGH-VALUE OPPORTUNITIES */

      topOpportunities.forEach((opportunity) => {
        addRow([
          "High-Value Opportunities",
          opportunity.title,
          formatStage(opportunity.stage),
          "",
          formatCurrency(opportunity.value),
          "",
          `Client: ${opportunity.clientName || "Unknown Client"}; Company: ${opportunity.clientCompany || ""}; Owner: ${opportunity.employeeName || "Unknown"}`,
          opportunity.expectedClose
            ? new Date(
                opportunity.expectedClose
              ).toLocaleDateString("en-IN")
            : "Not set"
        ]);
      });
    }

    /* SALES FORECAST */

    salesForecast.forEach((month) => {
      addRow([
        "Sales Forecast",
        month.month,
        "Projected Revenue",
        month.expectedDeals,
        formatCurrency(month.pipelineValue),
        formatCurrency(month.projectedRevenue),
        "Pipeline value and weighted revenue projection",
        month.monthKey || ""
      ]);
    });

    const csvContent =
      "\uFEFF" + rows.join("\r\n");

    const blob = new Blob(
      [csvContent],
      {
        type: "text/csv;charset=utf-8;"
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      `flowsync-analytics-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  return (
    <main className="analytics-page">
      <header className="analytics-page-header">
        <div>
          <p className="analytics-eyebrow">
            FLOWSYNC / PERFORMANCE
          </p>

          <h1>Analytics Overview</h1>

          <p className="analytics-page-subtitle">
            Review your sales pipeline, opportunity
            outcomes, and monthly deal creation.
          </p>
        </div>

        <div className="analytics-header-actions">
          <div className="analytics-user-chip">
            <span className="analytics-user-dot" />

            {analytics?.user?.name || "FlowSync User"}
            {" · "}
            {isAdmin ? "Admin" : "Employee"}
          </div>

          <button
            type="button"
            className="analytics-export-button"
            onClick={exportAnalyticsCSV}
          >
            Export CSV
          </button>
        </div>
      </header>

      <nav
        className="analytics-navigation"
        aria-label="Main navigation"
      >
        <Link to="/dashboard">
          Dashboard
        </Link>

        {isAdmin ? (
          <Link to="/employees">
            Employees
          </Link>
        ) : null}

        <Link to="/clients">
          Clients
        </Link>

        <Link to="/contacts">
          Contacts
        </Link>

        <Link to="/sales">
          Sales
        </Link>

        <Link to="/activities">
          Activities
        </Link>

        <Link
          className="analytics-navigation-active"
          to="/analytics"
        >
          Analytics
        </Link>
      </nav>

      {/* KPI CARDS */}

      <section className="analytics-section">
        <div className="analytics-section-heading">
          <div>
            <h2>Key Performance Indicators</h2>

            <p>
              Important metrics for your current sales
              pipeline.
            </p>
          </div>
        </div>

        <div className="analytics-metrics">
          {metricCards.map((metric) => (
            <MetricCard
              key={metric.label}
              label={metric.label}
              value={metric.value}
              detail={metric.detail}
            />
          ))}
        </div>
      </section>

      {/* MONTHLY DEAL TRENDS */}

      <section className="analytics-section">
        <div className="analytics-section-heading">
          <div>
            <h2>Monthly Deal Trends</h2>

            <p>
              Opportunities grouped by the month they
              were created, for the last six months.
            </p>
          </div>
        </div>

        <div className="analytics-chart-grid analytics-trends-grid">
          <ChartCard
            title="Deals Created Each Month"
            subtitle="Number of new sales opportunities"
          >
            <div className="analytics-chart-area">
              {monthlyDealTrends.length > 0 ? (
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={monthlyDealTrends}
                    margin={{
                      top: 10,
                      right: 12,
                      left: 0,
                      bottom: 0
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#263449"
                    />

                    <XAxis
                      dataKey="month"
                      tick={{
                        fill: "#9fb0c8",
                        fontSize: 12
                      }}
                      axisLine={{
                        stroke: "#34445a"
                      }}
                      tickLine={false}
                    />

                    <YAxis
                      allowDecimals={false}
                      tick={{
                        fill: "#9fb0c8",
                        fontSize: 12
                      }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <Tooltip
                      contentStyle={{
                        background: "#111c2e",
                        border: "1px solid #334155",
                        borderRadius: 10,
                        color: "#e5edf8"
                      }}
                      formatter={(value) => [
                        value,
                        "Deals created"
                      ]}
                    />

                    <Bar
                      dataKey="dealsCreated"
                      name="Deals created"
                      fill="#60a5fa"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="analytics-empty-chart">
                  No monthly data available.
                </div>
              )}
            </div>
          </ChartCard>

          <ChartCard
            title="Opportunity Value Created"
            subtitle="Current value of deals created in each month"
          >
            <div className="analytics-chart-area">
              {monthlyDealTrends.length > 0 ? (
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <AreaChart
                    data={monthlyDealTrends}
                    margin={{
                      top: 10,
                      right: 12,
                      left: 0,
                      bottom: 0
                    }}
                  >
                    <defs>
                      <linearGradient
                        id="dealValueGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#34d399"
                          stopOpacity={0.32}
                        />

                        <stop
                          offset="95%"
                          stopColor="#34d399"
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#263449"
                    />

                    <XAxis
                      dataKey="month"
                      tick={{
                        fill: "#9fb0c8",
                        fontSize: 12
                      }}
                      axisLine={{
                        stroke: "#34445a"
                      }}
                      tickLine={false}
                    />

                    <YAxis
                      tickFormatter={formatCompactCurrency}
                      tick={{
                        fill: "#9fb0c8",
                        fontSize: 12
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                    />

                    <Tooltip
                      contentStyle={{
                        background: "#111c2e",
                        border: "1px solid #334155",
                        borderRadius: 10,
                        color: "#e5edf8"
                      }}
                      formatter={(value) => [
                        formatCurrency(value),
                        "Opportunity value"
                      ]}
                    />

                    <Area
                      type="monotone"
                      dataKey="dealValue"
                      name="Opportunity value"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      fill="url(#dealValueGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="analytics-empty-chart">
                  No monthly data available.
                </div>
              )}
            </div>
          </ChartCard>
        </div>

        <p className="analytics-data-note">
          Note: monthly value is based on each opportunity's
          current value and creation date. It is not
          recognized revenue or the date a deal was won.
        </p>
      </section>

      {/* FEATURE 6: SALES FORECASTING */}

      <section className="analytics-section">
        <div className="analytics-section-heading">
          <div>
            <h2>Sales Forecasting & Revenue Projection</h2>

            <p>
              Estimate future revenue from active deals
              expected to close over the next six months.
            </p>
          </div>
        </div>

        {/* FORECAST KPI CARDS */}

        <div className="analytics-metrics">
          <MetricCard
            label="Forecast Pipeline Value"
            value={formatCurrency(forecastPipelineValue)}
            detail="Value of active deals expected to close"
          />

          <MetricCard
            label="Weighted Revenue Forecast"
            value={formatCurrency(forecastProjectedRevenue)}
            detail="Deal values adjusted by stage probability"
          />

          <MetricCard
            label="Expected Closing Deals"
            value={forecastOpportunityCount}
            detail="Active deals with expected close dates"
          />
        </div>

        {/* FORECAST CHART */}

        <div className="analytics-chart-grid">
          <ChartCard
            title="Six-Month Revenue Forecast"
            subtitle="Compare pipeline value with probability-weighted projected revenue"
            className="analytics-chart-wide"
          >
            <div className="analytics-chart-area">
              {salesForecast.length > 0 ? (
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={salesForecast}
                    margin={{
                      top: 12,
                      right: 16,
                      left: 8,
                      bottom: 8
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#263449"
                    />

                    <XAxis
                      dataKey="month"
                      tick={{
                        fill: "#9fb0c8",
                        fontSize: 12
                      }}
                      axisLine={{
                        stroke: "#34445a"
                      }}
                      tickLine={false}
                    />

                    <YAxis
                      tickFormatter={formatCompactCurrency}
                      tick={{
                        fill: "#9fb0c8",
                        fontSize: 11
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={70}
                    />

                    <Tooltip
                      contentStyle={{
                        background: "#111c2e",
                        border: "1px solid #334155",
                        borderRadius: 10,
                        color: "#e5edf8"
                      }}
                      formatter={(value, name) => [
                        formatCurrency(value),
                        name
                      ]}
                    />

                    <Legend
                      verticalAlign="bottom"
                      height={35}
                      wrapperStyle={{
                        color: "#b5c2d6",
                        fontSize: 12
                      }}
                    />

                    <Bar
                      dataKey="pipelineValue"
                      name="Pipeline Value"
                      fill="#60a5fa"
                      radius={[5, 5, 0, 0]}
                    />

                    <Bar
                      dataKey="projectedRevenue"
                      name="Projected Revenue"
                      fill="#34d399"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="analytics-empty-chart">
                  No sales forecast data available.
                </div>
              )}
            </div>
          </ChartCard>
        </div>

        <p className="analytics-data-note">
          Forecasts use illustrative stage probabilities:
          Lead 10%, Interested 20%, Meeting 35%,
          Proposal 60%, and Negotiation 80%.
          Won and Lost deals are excluded from the forecast.
          Estimates are not guaranteed revenue.
        </p>
      </section>

      {/* SALES FUNNEL ANALYSIS */}

      <section className="analytics-section">
        <div className="analytics-section-heading">
          <div>
            <h2>Sales Funnel & Conversion</h2>

            <p>
              Review deal distribution across the pipeline
              and the outcome of closed opportunities.
            </p>
          </div>
        </div>

        <SalesFunnel
          stageDistribution={stageDistribution}
          totalDeals={totalDeals}
          wonDeals={wonDeals}
          lostDeals={lostDeals}
        />
      </section>

      {/* SALES PIPELINE ANALYSIS */}

      <section className="analytics-section">
        <div className="analytics-section-heading">
          <div>
            <h2>Sales Pipeline Analysis</h2>

            <p>
              See how opportunities are distributed
              across stages and outcomes.
            </p>
          </div>
        </div>

        <div className="analytics-chart-grid">
          <ChartCard
            title="Deals by Stage"
            subtitle="Number of opportunities in each stage"
          >
            <div className="analytics-chart-area">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={stageDistribution}
                  margin={{
                    top: 8,
                    right: 12,
                    left: 0,
                    bottom: 24
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#263449"
                  />

                  <XAxis
                    dataKey="stage"
                    tickFormatter={formatStage}
                    interval={0}
                    angle={-22}
                    textAnchor="end"
                    height={58}
                    tick={{
                      fill: "#9fb0c8",
                      fontSize: 10
                    }}
                    axisLine={{
                      stroke: "#34445a"
                    }}
                    tickLine={false}
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={{
                      fill: "#9fb0c8",
                      fontSize: 12
                    }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#111c2e",
                      border: "1px solid #334155",
                      borderRadius: 10,
                      color: "#e5edf8"
                    }}
                    labelFormatter={formatStage}
                  />

                  <Bar
                    dataKey="count"
                    name="Deals"
                    fill="#818cf8"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Deal Outcomes"
            subtitle="Active opportunities compared with closed deals"
          >
            <div className="analytics-chart-area analytics-pie-area">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={outcomeData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    outerRadius={88}
                    innerRadius={48}
                    paddingAngle={3}
                  >
                    {outcomeData.map(
                      (entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={
                            OUTCOME_COLORS[
                              index % OUTCOME_COLORS.length
                            ]
                          }
                        />
                      )
                    )}
                  </Pie>

                  <Tooltip
                    contentStyle={{
                      background: "#111c2e",
                      border: "1px solid #334155",
                      borderRadius: 10,
                      color: "#e5edf8"
                    }}
                    formatter={(value, name) => [
                      value,
                      name
                    ]}
                  />

                  <Legend
                    verticalAlign="bottom"
                    height={30}
                    wrapperStyle={{
                      color: "#b5c2d6",
                      fontSize: 12
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Opportunity Value by Stage"
            subtitle="Current value of opportunities in each stage"
            className="analytics-chart-wide"
          >
            <div className="analytics-chart-area">
              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={stageDistribution}
                  margin={{
                    top: 8,
                    right: 16,
                    left: 8,
                    bottom: 24
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#263449"
                  />

                  <XAxis
                    dataKey="stage"
                    tickFormatter={formatStage}
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                    height={52}
                    tick={{
                      fill: "#9fb0c8",
                      fontSize: 10
                    }}
                    axisLine={{
                      stroke: "#34445a"
                    }}
                    tickLine={false}
                  />

                  <YAxis
                    tickFormatter={formatCompactCurrency}
                    tick={{
                      fill: "#9fb0c8",
                      fontSize: 11
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={66}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#111c2e",
                      border: "1px solid #334155",
                      borderRadius: 10,
                      color: "#e5edf8"
                    }}
                    labelFormatter={formatStage}
                    formatter={(value) => [
                      formatCurrency(value),
                      "Opportunity value"
                    ]}
                  />

                  <Bar
                    dataKey="value"
                    name="Opportunity value"
                    fill="#38bdf8"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      </section>

      {/* FEATURE 5: ADMIN-ONLY CLIENT INSIGHTS */}

      {isAdmin ? (
        <TopClientInsights
          topClients={topClients}
          topOpportunities={topOpportunities}
        />
      ) : null}

      {/* FEATURE 4: ADMIN-ONLY EMPLOYEE PERFORMANCE */}

      {isAdmin ? (
        <section className="analytics-section">
          <div className="analytics-section-heading">
            <div>
              <h2>Employee Performance Analysis</h2>

              <p>
                Track employee deals, compare sales results,
                and identify opportunities and successful
                sales across your organization.
              </p>
            </div>
          </div>

          {/* EMPLOYEE PERFORMANCE KPI CARDS */}

          <div className="analytics-metrics employee-performance-metrics">
            <MetricCard
              label="Employees with Deals"
              value={employeesWithDeals.length}
              detail="Employees with recorded opportunities"
            />

            <MetricCard
              label="Employee Win Rate"
              value={`${teamWinRate.toFixed(1)}%`}
              detail={
                `${teamWonDeals} won out of ` +
                `${teamClosedDeals} closed employee deals`
              }
            />

            <MetricCard
              label="Top Performer"
              value={
                topPerformer &&
                topPerformer.wonSalesValue > 0
                  ? topPerformer.name
                  : "—"
              }
              detail={
                topPerformer &&
                topPerformer.wonSalesValue > 0
                  ? formatCurrency(
                      topPerformer.wonSalesValue
                    ) + " in won sales"
                  : "No won sales value recorded yet"
              }
            />

            <MetricCard
              label="Employee Won Sales Value"
              value={formatCurrency(teamWonSalesValue)}
              detail="Combined value of employee won deals"
            />
          </div>

          {/* EMPLOYEE SALES CHARTS */}

          <div className="analytics-chart-grid">
            <ChartCard
              title="Won Sales Value by Employee"
              subtitle="Compare the value of successfully closed deals"
            >
              <div className="analytics-chart-area">
                {employeesWithDeals.length > 0 ? (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <BarChart
                      data={employeesWithDeals}
                      margin={{
                        top: 10,
                        right: 12,
                        left: 8,
                        bottom: 35
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#263449"
                      />

                      <XAxis
                        dataKey="name"
                        interval={0}
                        angle={-20}
                        textAnchor="end"
                        height={65}
                        tick={{
                          fill: "#9fb0c8",
                          fontSize: 10
                        }}
                        axisLine={{
                          stroke: "#34445a"
                        }}
                        tickLine={false}
                      />

                      <YAxis
                        tickFormatter={formatCompactCurrency}
                        tick={{
                          fill: "#9fb0c8",
                          fontSize: 11
                        }}
                        axisLine={false}
                        tickLine={false}
                        width={65}
                      />

                      <Tooltip
                        contentStyle={{
                          background: "#111c2e",
                          border: "1px solid #334155",
                          borderRadius: 10,
                          color: "#e5edf8"
                        }}
                        formatter={(value) => [
                          formatCurrency(value),
                          "Won sales value"
                        ]}
                      />

                      <Bar
                        dataKey="wonSalesValue"
                        name="Won sales value"
                        fill="#34d399"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="analytics-empty-chart">
                    No employee sales data available.
                  </div>
                )}
              </div>
            </ChartCard>

            <ChartCard
              title="Win Rate by Employee"
              subtitle="Percentage of closed employee deals that were won"
            >
              <div className="analytics-chart-area">
                {employeesWithClosedDeals.length > 0 ? (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <BarChart
                      data={employeesWithClosedDeals}
                      margin={{
                        top: 10,
                        right: 12,
                        left: 0,
                        bottom: 35
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#263449"
                      />

                      <XAxis
                        dataKey="name"
                        interval={0}
                        angle={-20}
                        textAnchor="end"
                        height={65}
                        tick={{
                          fill: "#9fb0c8",
                          fontSize: 10
                        }}
                        axisLine={{
                          stroke: "#34445a"
                        }}
                        tickLine={false}
                      />

                      <YAxis
                        domain={[0, 100]}
                        tickFormatter={(value) =>
                          `${value}%`
                        }
                        tick={{
                          fill: "#9fb0c8",
                          fontSize: 11
                        }}
                        axisLine={false}
                        tickLine={false}
                      />

                      <Tooltip
                        contentStyle={{
                          background: "#111c2e",
                          border: "1px solid #334155",
                          borderRadius: 10,
                          color: "#e5edf8"
                        }}
                        formatter={(value) => [
                          `${Number(value).toFixed(1)}%`,
                          "Win rate"
                        ]}
                      />

                      <Bar
                        dataKey="winRate"
                        name="Win rate"
                        fill="#818cf8"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="analytics-empty-chart">
                    No closed employee deals available.
                  </div>
                )}
              </div>
            </ChartCard>
          </div>

          <p className="analytics-data-note">
            Employee win rate is calculated as won deals
            divided by won plus lost deals. The top performer
            is identified by won sales value. Only employee
            deals are included in these employee comparisons.
          </p>

          {/* EMPLOYEE PERFORMANCE TABLE */}

          <div className="analytics-section-heading">
            <div>
              <h2>Employee Performance Details</h2>

              <p>
                Review each employee's deals, win rate,
                active pipeline, and won sales value.
              </p>
            </div>
          </div>

          <div className="analytics-table-wrapper">
            <table className="analytics-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Total Deals</th>
                  <th>Active</th>
                  <th>Won</th>
                  <th>Lost</th>
                  <th>Win Rate</th>
                  <th>Active Pipeline</th>
                  <th>Won Sales Value</th>
                </tr>
              </thead>

              <tbody>
                {employeePerformance.length > 0 ? (
                  employeePerformance.map(
                    (employee) => (
                      <tr key={employee.id}>
                        <td>
                          <strong>{employee.name}</strong>

                          <span className="analytics-table-email">
                            {employee.email}
                          </span>
                        </td>

                        <td>{employee.totalDeals}</td>

                        <td>{employee.activeDeals}</td>

                        <td>{employee.wonDeals}</td>

                        <td>{employee.lostDeals}</td>

                        <td>
                          {employee.closedDeals > 0
                            ? `${employee.winRate.toFixed(1)}%`
                            : "—"}
                        </td>

                        <td>
                          {formatCurrency(
                            employee.activePipelineValue
                          )}
                        </td>

                        <td>
                          {formatCurrency(
                            employee.wonSalesValue
                          )}
                        </td>
                      </tr>
                    )
                  )
                ) : (
                  <tr>
                    <td
                      colSpan="8"
                      className="analytics-empty-table"
                    >
                      No employee deal data available yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </main>
  );
}