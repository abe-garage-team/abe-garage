import { useState } from 'react';

const EMPTY = {
  year: '',
  make: '',
  model: '',
  type: '',
  mileage: '',
  plate: '',
  vin: '',
  color: '',
};

const FIELDS = [
  ['year', 'Year', 'number', true],
  ['make', 'Make', 'text', true],
  ['model', 'Model', 'text', true],
  ['type', 'Type', 'text', true],
  ['mileage', 'Mileage', 'number', true],
  ['plate', 'Plate', 'text', true],
  ['vin', 'VIN (optional)', 'text', false],
  ['color', 'Color', 'text', true],
];

export function toFormValues(vehicle) {
  if (!vehicle) return EMPTY;
  const values = { ...EMPTY };
  for (const key of Object.keys(EMPTY))
    values[key] = vehicle[key] == null ? '' : String(vehicle[key]);
  return values;
}

// Build the API body. For an edit, only fields that differ from the loaded vehicle are sent,
// because PATCH /vehicles/:id requires at least one field and rejects unchanged plates.
export function toPayload(values, original) {
  const payload = {};
  for (const key of Object.keys(EMPTY)) {
    const raw = values[key].trim();
    const value = key === 'year' || key === 'mileage' ? Number(raw) : raw;
    if (original && String(original[key] ?? '') === raw) continue;
    if (key === 'vin' && raw === '') {
      if (original) payload.vin = null;
      continue;
    }
    payload[key] = value;
  }
  return payload;
}

export function missingRequired(values) {
  return FIELDS.filter(([key, , , required]) => required && values[key].trim() === '').map(
    ([, label]) => label,
  );
}

export default function VehicleForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toFormValues(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const missing = missingRequired(values);
    if (missing.length) {
      setError(`Please fill in: ${missing.join(', ')}.`);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err.message || 'Could not save the vehicle.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      <div className="row g-3">
        {FIELDS.map(([key, label, type, required]) => (
          <div className="col-md-6" key={key}>
            <label htmlFor={`vehicle-${key}`} className="form-label fw-semibold">
              {label}
            </label>
            <input
              id={`vehicle-${key}`}
              name={key}
              type={type}
              className="form-control"
              value={values[key]}
              onChange={handleChange}
              required={required}
              min={type === 'number' ? 0 : undefined}
              maxLength={type === 'text' ? 100 : undefined}
              disabled={saving}
            />
          </div>
        ))}
      </div>
      <div className="d-flex gap-2 mt-4">
        <button type="submit" className="btn btn-danger fw-bold" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
