import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

const Navbar = ({ user, onLogout }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    onLogout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-content">
        <Link to="/" className="navbar-brand">
          🏥 ClinicCare
        </Link>
        <ul className="navbar-nav">
          {user ? (
            <>
              <li>
                <Link 
                  to={user.role === 'doctor' ? '/doctor-dashboard' : '/patient-dashboard'} 
                  className="nav-link"
                >
                  Dashboard
                </Link>
              </li>
              <li>
                <Link to="/appointments" className="nav-link">
                  Appointments
                </Link>
              </li>
              <li>
                <span className="nav-link">
                  Welcome, {user.name} ({user.role})
                </span>
              </li>
              <li>
                <button onClick={handleLogout} className="btn btn-outline btn-sm">
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li>
                <Link to="/login" className="nav-link">
                  Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register
                </Link>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
};

export default Navbar;