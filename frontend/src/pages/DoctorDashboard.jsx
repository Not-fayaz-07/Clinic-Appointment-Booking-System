import React, { useState, useEffect } from 'react';
import { doctorDashboardAPI } from '../Service/api';

const DoctorsDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [todayAppointments, setTodayAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDashboardData();
    fetchTodayAppointments();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await doctorDashboardAPI.getDashboardData();
      const data = response?.data?.data || null;
      setDashboardData(data);
    } catch (err) {
      setError('Failed to load dashboard data');
    }
  };

  const fetchTodayAppointments = async () => {
    try {
      const response = await doctorDashboardAPI.getTodayAppointments();
      const appointmentsArray = response?.data?.data;
      setTodayAppointments(Array.isArray(appointmentsArray) ? appointmentsArray : []);
      console.log('Today Appointments API Response:', response);
    } catch (err) {
      setError('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  const updateAppointmentStatus = async (appointmentId, status) => {
    try {
      await doctorDashboardAPI.updateAppointmentStatus(appointmentId, status);
      fetchTodayAppointments();
    } catch (err) {
      setError('Failed to update appointment status');
    }
  };

  if (loading) {
    return (
      <div className="text-center mt-4">
        <div className="loading" style={{ width: '40px', height: '40px' }}></div>
        <p className="mt-2">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between align-center mb-4">
        <h1>Doctor Dashboard</h1>
        <div className="text-right">
          <p style={{ color: 'var(--text-secondary)' }}>
            {new Date().toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </p>
        </div>
      </div>

      {error && (
        <div className="form-error mb-3" style={{ padding: '12px', backgroundColor: '#fee2e2', borderRadius: '8px' }}>
          {error}
        </div>
      )}

      {/* Dashboard Stats */}
      {dashboardData && (
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="card text-center">
            <h3 style={{ color: 'var(--primary-color)' }}>{dashboardData.todayAppointments || 0}</h3>
            <p>Today's Appointments</p>
          </div>
          <div className="card text-center">
            <h3 style={{ color: 'var(--secondary-color)' }}>{dashboardData.totalPatients || 0}</h3>
            <p>Total Patients</p>
          </div>
          <div className="card text-center">
            <h3 style={{ color: 'var(--warning-color)' }}>{dashboardData.pendingAppointments || 0}</h3>
            <p>Pending Appointments</p>
          </div>
        </div>
      )}

      {/* Today's Appointments */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Today's Appointments</h3>
        </div>
        
        {todayAppointments.length === 0 ? (
          <p className="text-center" style={{ color: 'var(--text-secondary)' }}>
            No appointments scheduled for today.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Patient</th>
                  <th>Contact</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {todayAppointments.map((appointment) => (
                  <tr key={appointment._id}>
                    <td>{new Date(appointment.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                    <td>{appointment.patientName || 'N/A'}</td>
                    <td>{appointment.patientPhone || 'N/A'}</td>
                    <td>{appointment.appointmentType || 'Consultation'}</td>
                    <td>
                      <span className={`status-badge status-${appointment.status}`}>
                        {appointment.status}
                      </span>
                    </td>
                    <td>
                      {appointment.status === 'confirmed' && (
                        <div className="flex gap-1">
                          <button 
                            className="btn btn-secondary btn-sm"
                            onClick={() => updateAppointmentStatus(appointment._id, 'completed')}
                          >
                            Complete
                          </button>
                          <button 
                            className="btn btn-danger btn-sm"
                            onClick={() => updateAppointmentStatus(appointment._id, 'cancelled')}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {appointment.status === 'pending' && (
                        <div className="flex gap-1">
                          <button 
                            className="btn btn-secondary btn-sm"
                            onClick={() => updateAppointmentStatus(appointment._id, 'confirmed')}
                          >
                            Confirm
                          </button>
                          <button 
                            className="btn btn-danger btn-sm"
                            onClick={() => updateAppointmentStatus(appointment._id, 'cancelled')}
                          >
                            Reject
                          </button>
                        </div>
                      )}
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

export default DoctorsDashboard;