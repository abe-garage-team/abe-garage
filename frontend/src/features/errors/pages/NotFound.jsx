import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import '../../../styles/fe04.css';
export default function NotFound() {
  return (
    <section className="ag-card page-narrow missing-page">
      <Wrench size={42} aria-hidden="true" />
      <p className="eyebrow">404 · A wrong turn</p>
      <h1 className="page-title">Let’s get you back on the road.</h1>
      <p>We couldn’t find this page. Check the address or head back to the garage.</p>
      <div className="fe-actions">
        <Link to="/" className="btn btn-brand">
          Back to home
        </Link>
        <Link to="/contact" className="btn btn-outline-secondary">
          Contact the garage
        </Link>
      </div>
    </section>
  );
}
