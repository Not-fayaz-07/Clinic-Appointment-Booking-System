import React, { useState, useEffect } from 'react';
import { appointmentAPI } from '../Service/api';

const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [filteredAppointments, setFilteredAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  // Fetch all appointments on mount
  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        const response = await appointmentAPI.getAppointments();
        const data = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data.data)
        ? response.data.data
        : [];
        setAppointments(data);
        console.log("Appointments API response:", response.data);
      } catch (err) {
        setError('Failed to load appointments');
      } finally {
        setLoading(false);
      }
    };

    fetchAppointments();
  }, []);

  // Filter appointments whenever appointments or filter changes
  useEffect(() => {
    let filtered = appointments || [];

    if (filter !== 'all') {
      filtered = filtered.filter(appointment => appointment.status === filter);
    }

    // Sort by appointment date (newest first)
    filtered.sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate));

    setFilteredAppointments(filtered);
  }, [appointments, filter]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return 'var(--success-color)';
      case 'pending':
        return 'var(--warning-color)';
      case 'cancelled':
        return 'var(--error-color)';
      case 'completed':
        return 'var(--secondary-color)';
      default:
        return 'var(--text-secondary)';
    }
  };

  if (loading) {
    return (
      <div className="text-center mt-4">
        <div className="loading" style={{ width: '40px', height: '40px' }}></div>
        <p className="mt-2">Loading appointments...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between align-center mb-4">
        <h1>All Appointments</h1>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="form-control"
            style={{ width: 'auto' }}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          className="form-error mb-3"
          style={{ padding: '12px', backgroundColor: '#fee2e2', borderRadius: '8px' }}
        >
          {error}
        </div>
      )}

      {/* Appointments Stats */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <div className="card text-center">
          <h3 style={{ color: 'var(--text-secondary)' }}>{appointments.length}</h3>
          <p>Total</p>
        </div>
        <div className="card text-center">
          <h3 style={{ color: 'var(--warning-color)' }}>
            {appointments.filter(a => a.status === 'pending').length}
          </h3>
          <p>Pending</p>
        </div>
        <div className="card text-center">
          <h3 style={{ color: 'var(--success-color)' }}>
            {appointments.filter(a => a.status === 'confirmed').length}
          </h3>
          <p>Confirmed</p>
        </div>
        <div className="card text-center">
          <h3 style={{ color: 'var(--secondary-color)' }}>
            {appointments.filter(a => a.status === 'completed').length}
          </h3>
          <p>Completed</p>
        </div>
      </div>

      {/* Appointments List */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            Appointments ({filteredAppointments.length})
          </h3>
        </div>

        {filteredAppointments.length === 0 ? (
          <p className="text-center" style={{ color: 'var(--text-secondary)' }}>
            No appointments found for the selected filter.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {filteredAppointments.map((appointment) => (
                  <tr key={appointment._id}>
                    <td>
                      <div>
                        <strong>{new Date(appointment.appointmentDate).toLocaleDateString()}</strong>
                        <br />
                        <small style={{ color: 'var(--text-secondary)' }}>
                          {new Date(appointment.appointmentDate).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </small>
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong>{appointment.patientName || 'N/A'}</strong>
                        <br />
                        <small style={{ color: 'var(--text-secondary)' }}>
                          {appointment.patientPhone || 'No phone'}
                        </small>
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong>Dr. {appointment.doctorName || 'N/A'}</strong>
                        <br />
                        <small style={{ color: 'var(--text-secondary)' }}>
                          {appointment.doctorSpecialization || 'N/A'}
                        </small>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          textTransform: 'capitalize',
                          padding: '4px 8px',
                          backgroundColor: 'var(--background)',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}
                      >
                        {appointment.appointmentType}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`status-badge status-${appointment.status}`}
                        style={{ color: getStatusColor(appointment.status) }}
                      >
                        {appointment.status}
                      </span>
                    </td>
                    <td>
                      <small style={{ color: 'var(--text-secondary)' }}>
                        {appointment.notes
                          ? appointment.notes.length > 50
                            ? appointment.notes.substring(0, 50) + '...'
                            : appointment.notes
                          : 'No notes'}
                      </small>
                    </td>
                    <td>
                      <small style={{ color: 'var(--text-secondary)' }}>
                        {new Date(appointment.createdAt).toLocaleDateString()}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Appointments;
