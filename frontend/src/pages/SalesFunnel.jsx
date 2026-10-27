import React from "react";

const FUNNEL_STAGES = [
  { key: "LEAD", label: "Lead" },
  { key: "INTERESTED", label: "Interested" },
  { key: "MEETING", label: "Meeting" },
  { key: "PROPOSAL", label: "Proposal" },
  { key: "NEGOTIATION", label: "Negotiation" },
  { key: "WON", label: "Won" }
];

function getStageKey(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
}

export default function SalesFunnel({
  stageDistribution = []
}) {
  const stageCounts = {};

  stageDistribution.forEach((item) => {
    const stage = getStageKey(item.stage);

    const count = Number(
      item.count ??
      item.deals ??
      item.dealCount ??
      item.total ??
      item._count?._all ??
      0
    );

    stageCounts[stage] = count;
  });

  const getCount = (stage) => stageCounts[stage] || 0;

  const totalDeals = Object.values(stageCounts).reduce(
    (total, count) => total + count,
    0
  );

  const wonDeals = getCount("WON");
  const lostDeals = getCount("LOST");
  const closedDeals = wonDeals + lostDeals;

  const winRate =
    closedDeals > 0
      ? (wonDeals / closedDeals) * 100
      : 0;

  const highestCount = Math.max(
    1,
    ...FUNNEL_STAGES.map((stage) => getCount(stage.key))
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
                    <span>{percentage.toFixed(1)}%</span>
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
        Stage percentages show each stage’s share of
        all current deals. They are not historical
        stage-to-stage conversion rates.
      </p>
    </section>
  );
}