import { computeTotals } from '../lib/pdf.js';

export function BudgetBar({ trip }) {
  const t = computeTotals(trip);
  const budget = Number(trip.totalBudget) || 0;
  const pct = budget > 0 ? Math.min(100, (t.total / budget) * 100) : 0;
  const over = budget > 0 && t.total > budget;

  const seg = (val) => budget > 0 ? `${(val / budget) * 100}%` : '0%';

  return (
    <div className="budget-bar">
      <div className="budget-bar-track">
        <div className="seg seg-hotel" style={{ width: seg(t.hotel) }} title={`Hotel $${t.hotel}`} />
        <div className="seg seg-flights" style={{ width: seg(t.flights) }} title={`Flights $${t.flights}`} />
        <div className="seg seg-activities" style={{ width: seg(t.activities) }} title={`Activities $${t.activities}`} />
        <div className="seg seg-dining" style={{ width: seg(t.dining) }} title={`Dining $${t.dining}`} />
        <div className="seg seg-sights" style={{ width: seg(t.sights) }} title={`Sights $${t.sights}`} />
      </div>
      <div className="budget-bar-legend">
        <Item color="--c-hotel" label="Hotel" val={t.hotel} />
        <Item color="--c-flights" label="Flights" val={t.flights} />
        <Item color="--c-activities" label="Activities" val={t.activities} />
        <Item color="--c-dining" label="Dining" val={t.dining} />
        <Item color="--c-sights" label="Sights" val={t.sights} />
        <div className="budget-total">
          <strong>${t.total}</strong>
          <span> / ${budget}</span>
          <span className={over ? 'over' : 'under'}>
            {' '}({over ? '+' : ''}${Math.abs(budget - t.total)} {over ? 'over' : 'left'})
          </span>
        </div>
      </div>
      <div className="budget-bar-pct" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Item({ color, label, val }) {
  return (
    <div className="legend-item">
      <span className="dot" style={{ background: `var(${color})` }} />
      <span>{label}</span>
      <span className="legend-val">${val}</span>
    </div>
  );
}
