import React, { useState, useEffect } from 'react';
import { patientDashboardAPI, appointmentAPI, doctorAPI } from '../Service/api';

const PatientDashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    upcomingAppointments: 0,
    totalAppointments: 0,
    lastVisit: 'Never'
  });
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    doctorId: '',
    appointmentDate: '',
    appointmentTime: '',
    appointmentType: 'consultation',
    notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchDashboardData();
    fetchUpcomingAppointments();
    fetchDoctors();
  }, []);

  // Fetch dashboard stats
  const fetchDashboardData = async () => {
    try {
      const response = await patientDashboardAPI.getDashboardData();
      const data = response?.data?.data || {};
      setDashboardData(data);
    } catch (err) {
      setError('Failed to load dashboard data');
    }
  };

  // Fetch upcoming appointments
  const fetchUpcomingAppointments = async () => {
    try {
      const response = await patientDashboardAPI.getUpcomingAppointments();
      const appointments = Array.isArray(response?.data?.data) ? response.data.data : [];
      setUpcomingAppointments(appointments);
    } catch (err) {
      setError('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  // Fetch doctor list
  // const fetchDoctors = async () => {
  //   try {
  //     const response = await doctorAPI.getDoctors();
  //     console.log('Doctors fetched:', response.data); // Debug log
  //     const doctorsList = Array.isArray(response.data)
  //       ? response.data
  //       : Array.isArray(response.data.data)
  //         ? response.data.data
  //         : [];
  //     setDoctors(doctorsList);
  //   } catch (err) {
  //     console.error('Failed to load doctors', err);
  //     setError('Failed to load doctors');
  //   }
  // };

  const fetchDoctors = async () => {
  try {
    const response = await doctorAPI.getDoctors();
    console.log('Raw response:', response);

    const doctorsList = response.data?.data || [];
    setDoctors(doctorsList);

    if (doctorsList.length === 0) {
      console.log('No doctors found');
    }
  } catch (err) {
    console.error('Failed to load doctors', err);
    setError('Failed to load doctors');
  }
};


  // Handle booking form input
  const handleBookingChange = (e) => {
    setBookingForm({
      ...bookingForm,
      [e.target.name]: e.target.value,
    });
  };

  // Submit booking form
  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const appointmentDateTime = new Date(`${bookingForm.appointmentDate}T${bookingForm.appointmentTime}`);
      
      await appointmentAPI.createAppointment({
        ...bookingForm,
        appointmentDate: appointmentDateTime.toISOString(),
      });
      
      setSuccess('Appointment booked successfully!');
      setShowBookingForm(false);
      setBookingForm({
        doctorId: '',
        appointmentDate: '',
        appointmentTime: '',
        appointmentType: 'consultation',
        notes: '',
      });

      // Refresh dashboard and appointments
      fetchDashboardData();
      fetchUpcomingAppointments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to book appointment');
    }
  };

  // Cancel appointment
  const cancelAppointment = async (appointmentId) => {
    if (window.confirm('Are you sure you want to cancel this appointment?')) {
      try {
        await appointmentAPI.cancelAppointment(appointmentId);
        setSuccess('Appointment cancelled successfully');
        fetchUpcomingAppointments();
        fetchDashboardData();
      } catch (err) {
        setError('Failed to cancel appointment');
      }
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
        <h1>Patient Dashboard</h1>
        <button 
          className="btn btn-primary"
          onClick={() => setShowBookingForm(!showBookingForm)}
        >
          {showBookingForm ? 'Cancel' : 'Book New Appointment'}
        </button>
      </div>

      {error && (
        <div className="form-error mb-3" style={{ padding: '12px', backgroundColor: '#fee2e2', borderRadius: '8px' }}>
          {error}
        </div>
      )}

      {success && (
        <div className="mb-3" style={{ padding: '12px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: '8px' }}>
          {success}
        </div>
      )}

      {/* Dashboard Stats */}
      {dashboardData && (
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="card text-center">
            <h3 style={{ color: 'var(--primary-color)' }}>{dashboardData.upcomingAppointments || 0}</h3>
            <p>Upcoming Appointments</p>
          </div>
          <div className="card text-center">
            <h3 style={{ color: 'var(--secondary-color)' }}>{dashboardData.totalAppointments || 0}</h3>
            <p>Total Appointments</p>
          </div>
          <div className="card text-center">
            <h3 style={{ color: 'var(--warning-color)' }}>{dashboardData.lastVisit || 'Never'}</h3>
            <p>Last Visit</p>
          </div>
        </div>
      )}

      {/* Book Appointment Form */}
      {showBookingForm && (
        <div className="card mb-4">
          <div className="card-header">
            <h3 className="card-title">Book New Appointment</h3>
          </div>
          
          <form onSubmit={handleBookingSubmit}>
            <div className="form-group">
              <label htmlFor="doctorId" className="form-label">Select Doctor</label>
              <select
                id="doctorId"
                name="doctorId"
                className="form-control"
                value={bookingForm.doctorId}
                onChange={handleBookingChange}
                required
              >
                <option value="">Choose a doctor...</option>
                {doctors.map((doctor) => (
                  <option key={doctor._id} value={doctor._id}>
                    Dr. {doctor.name} - {doctor.specialization}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="form-group">
                <label htmlFor="appointmentDate" className="form-label">Date</label>
                <input
                  type="date"
                  id="appointmentDate"
                  name="appointmentDate"
                  className="form-control"
                  value={bookingForm.appointmentDate}
                  onChange={handleBookingChange}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="appointmentTime" className="form-label">Time</label>
                <input
                  type="time"
                  id="appointmentTime"
                  name="appointmentTime"
                  className="form-control"
                  value={bookingForm.appointmentTime}
                  onChange={handleBookingChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="appointmentType" className="form-label">Appointment Type</label>
              <select
                id="appointmentType"
                name="appointmentType"
                className="form-control"
                value={bookingForm.appointmentType}
                onChange={handleBookingChange}
              >
                <option value="consultation">Consultation</option>
                <option value="follow-up">Follow-up</option>
                <option value="check-up">Regular Check-up</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="notes" className="form-label">Additional Notes (Optional)</label>
              <textarea
                id="notes"
                name="notes"
                className="form-control"
                rows="3"
                value={bookingForm.notes}
                onChange={handleBookingChange}
                placeholder="Any additional information or symptoms..."
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Book Appointment
            </button>
          </form>
        </div>
      )}

      {/* Upcoming Appointments */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Upcoming Appointments</h3>
        </div>
        
        {upcomingAppointments.length === 0 ? (
          <p className="text-center" style={{ color: 'var(--text-secondary)' }}>
            No upcoming appointments found.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Doctor</th>
                  <th>Specialization</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {upcomingAppointments.map((appointment) => (
                  <tr key={appointment._id}>
                    <td>
                      {new Date(appointment.appointmentDate).toLocaleDateString()} <br />
                      <small>{new Date(appointment.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                    </td>
                    <td>Dr. {appointment.doctorName || 'N/A'}</td>
                    <td>{appointment.doctorSpecialization || 'N/A'}</td>
                    <td>{appointment.appointmentType}</td>
                    <td>
                      <span className={`status-badge status-${appointment.status}`}>
                        {appointment.status}
                      </span>
                    </td>
                    <td>
                      {appointment.status === 'pending' && (
                        <button 
                          className="btn btn-danger btn-sm"
                          onClick={() => cancelAppointment(appointment._id)}
                        >
                          Cancel
                        </button>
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

export default PatientDashboard;
