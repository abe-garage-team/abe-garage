import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchVehicleById, updateVehicle } from '../../../services/vehicle.service.js';
import VehicleForm, { toPayload } from '../components/VehicleForm.jsx';

// BE-023: PATCH /api/vehicles/:vehicle_id with only the fields that changed.
export default function EditVehicle() {
  const { vehicle_id: vehicleId } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    fetchVehicleById(vehicleId)
      .then((data) => active && setVehicle(data))
      .catch((err) => active && setLoadError(err.message || 'Could not load the vehicle.'));
    return () => {
      active = false;
    };
  }, [vehicleId]);

  async function handleSubmit(values) {
    const changes = toPayload(values, vehicle);
    if (Object.keys(changes).length === 0) {
      navigate(`/admin/vehicle/${vehicleId}`);
      return;
    }
    await updateVehicle(vehicleId, changes);
    navigate(`/admin/vehicle/${vehicleId}`, { state: { flash: 'Vehicle updated.' } });
  }

  return (
    <div className="container-fluid p-0">
      <div className="mb-4 d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center">
          <h2 className="fw-bold mb-0" style={{ color: '#0d1b42' }}>
            Edit vehicle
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
        <Link to={`/admin/vehicle/${vehicleId}`} className="btn btn-outline-secondary btn-sm">
          ← Back to Vehicle
        </Link>
      </div>
      <div className="card shadow-sm border-0" style={{ maxWidth: '760px' }}>
        <div className="card-body p-4">
          {loadError && (
            <div className="alert alert-danger" role="alert">
              {loadError}
            </div>
          )}
          {!vehicle && !loadError && <p className="text-muted mb-0">Loading vehicle…</p>}
          {vehicle && (
            <VehicleForm
              key={vehicle.vehicle_id}
              initial={vehicle}
              submitLabel="Save changes"
              onSubmit={handleSubmit}
              onCancel={() => navigate(`/admin/vehicle/${vehicleId}`)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
