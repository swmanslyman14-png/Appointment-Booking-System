export default function WorkspaceSummary({ items }) {
  return (
    <div className="workspace-summary">
      {items.map(({ label, value, icon }) => (
        <div className="summary-tile" key={label}>
          <span className="summary-icon" aria-hidden="true">{icon}</span>
          <div><div className="summary-value">{value}</div><div className="summary-label">{label}</div></div>
        </div>
      ))}
    </div>
  );
}
