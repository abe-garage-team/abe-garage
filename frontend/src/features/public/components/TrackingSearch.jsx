import '../../../styles/fe04.css';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { readTrackingCode } from '../../../utils/tracking-code.js';

export default function TrackingSearch() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    const hash = readTrackingCode(code);
    if (!hash) {
      setError('Paste the full tracking link or the 64-character code from your email.');
      return;
    }
    navigate(`/order-status/${hash}`);
  }
  return (
    <form onSubmit={submit} className="tracking-search no-print">
      <label htmlFor="tracking-code">Check my car</label>
      <p>Already left your car with us? Follow the progress of your repair.</p>
      <div className="tracking-search-row">
        <input
          id="tracking-code"
          className="form-control"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setError('');
          }}
          placeholder="Paste your private tracking link or code"
          required
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'tracking-code-error' : undefined}
        />
        <button className="btn btn-brand" type="submit">
          <Search size={18} aria-hidden="true" />
          Track my car
        </button>
      </div>
      {error && (
        <p className="text-danger mt-2" role="alert" id="tracking-code-error">
          {error}
        </p>
      )}
    </form>
  );
}
