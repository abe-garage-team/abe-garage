import { useState } from 'react';

// One dropdown per job line. Choosing a technician calls onAssign(line, technicianId);
// the parent reloads the order so the row shows the saved name.
export default function AssignSelect({ line, technicians, onAssign }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const current = line.technician_id ?? '';
  const known = technicians.some((t) => t.employee_id === line.technician_id);

  async function handleChange(event) {
    const value = event.target.value;
    if (value === '' || Number(value) === line.technician_id) return;
    setSaving(true);
    setError('');
    try {
      await onAssign(line, Number(value));
    } catch (err) {
      setError(err.message || 'Could not assign technician');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ord-assign">
      <label className="visually-hidden" htmlFor={`assign-${line.line_id}`}>
        Technician for {line.service_name}
      </label>
      <select
        id={`assign-${line.line_id}`}
        className="form-select form-select-sm"
        value={current}
        onChange={handleChange}
        disabled={saving}
      >
        <option value="">Unassigned</option>
        {!known && line.technician_id && (
          <option value={line.technician_id}>{line.technician_name}</option>
        )}
        {technicians.map((t) => (
          <option key={t.employee_id} value={t.employee_id}>
            {t.first_name} {t.last_name}
          </option>
        ))}
      </select>
      {error && (
        <span className="text-danger small" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
