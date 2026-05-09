export default function KPICard({ label, value, unit, subtext, color = 'text-white' }) {
  return (
    <div className="bg-dark-surface border border-dark-border rounded-lg p-5">
      <p className="text-gray-400 text-xs uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-bold mt-2 ${color}`}>
        {unit && <span className="text-lg mr-1">{unit}</span>}
        {typeof value === 'number' ? value.toLocaleString('fr-FR') : value}
      </p>
      {subtext && <p className="text-gray-500 text-xs mt-1">{subtext}</p>}
    </div>
  );
}
