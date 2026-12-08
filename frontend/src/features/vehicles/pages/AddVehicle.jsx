import { Link, useNavigate, useParams } from 'react-router-dom';
import { createVehicle } from '../../../services/vehicle.service.js';
import VehicleForm, { toPayload } from '../components/VehicleForm.jsx';

// BE-020: POST /api/vehicles for the customer in the URL.
export default function AddVehicle() {
  const { customer_id: customerId } = useParams();
  const navigate = useNavigate();

  async function handleSubmit(values) {
    const vehicle = await createVehicle({ customer_id: Number(customerId), ...toPayload(values) });
    navigate(`/admin/vehicle/${vehicle.vehicle_id}`, { state: { flash: 'Vehicle added.' } });
  }

  return (
    <div className="container-fluid p-0">
      <div className="mb-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center">
          <h2 className="fw-bold mb-0" style={{ color: '#0d1b42' }}>
            Add a vehicle
          </h2>
          <span
            style={{
              display: 'inline-block',
              width: '42px',
              height: '4px',
              backgroundColor: '#df251c',
              marginLeft: '12px',
              borderRadius: '2px',
            }}
          />
        </div>
        <Link to={`/admin/customer/${customerId}`} className="btn btn-outline-secondary btn-sm">
          ← Back to Customer Profile
        </Link>
      </div>
      <div className="card shadow-sm border-0" style={{ maxWidth: '760px' }}>
        <div className="card-body p-4">
          <VehicleForm
            submitLabel="Add vehicle"
            onSubmit={handleSubmit}
            onCancel={() => navigate(`/admin/customer/${customerId}`)}
          />
        </div>
      </div>
    </div>
  );
}
