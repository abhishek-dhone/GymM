import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

const Navbar = () => {
  const { user, logout, isAuthenticated, isAdmin, isMember } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = async () => {
    setIsMenuOpen(false);
    await logout();
    navigate('/');
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-logo" onClick={() => setIsMenuOpen(false)}>
          💪 GymFit
        </Link>

        <div
          className="menu-icon"
          onClick={toggleMenu}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggleMenu()}
          role="button"
          tabIndex={0}
          aria-label="Toggle navigation menu"
          aria-expanded={isMenuOpen}
        >
          <span className={isMenuOpen ? 'menu-icon-line open' : 'menu-icon-line'}></span>
          <span className={isMenuOpen ? 'menu-icon-line open' : 'menu-icon-line'}></span>
          <span className={isMenuOpen ? 'menu-icon-line open' : 'menu-icon-line'}></span>
        </div>

        <ul className={isMenuOpen ? 'nav-menu active' : 'nav-menu'}>
          <li className="nav-item">
            <Link to="/" className="nav-link" onClick={() => setIsMenuOpen(false)}>
              Home
            </Link>
          </li>
          <li className="nav-item">
            <Link to="/about" className="nav-link" onClick={() => setIsMenuOpen(false)}>
              About
            </Link>
          </li>
          <li className="nav-item">
            <Link to="/pricing" className="nav-link" onClick={() => setIsMenuOpen(false)}>
              Pricing
            </Link>
          </li>
          <li className="nav-item">
            <Link to="/contact" className="nav-link" onClick={() => setIsMenuOpen(false)}>
              Contact
            </Link>
          </li>

          {isAuthenticated ? (
            <>
              {isAdmin && (
                <li className="nav-item">
                  <Link to="/admin/dashboard" className="nav-link" onClick={() => setIsMenuOpen(false)}>
                    Dashboard
                  </Link>
                </li>
              )}
              {isMember && (
                <li className="nav-item">
                  <Link to="/member/dashboard" className="nav-link" onClick={() => setIsMenuOpen(false)}>
                    My Dashboard
                  </Link>
                </li>
              )}
              <li className="nav-item">
                <span className="nav-link user-name">Hello, {user?.name}</span>
              </li>
              <li className="nav-item">
                <button className="nav-btn logout-btn" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li className="nav-item">
                <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                  <button className="nav-btn login-btn">Login</button>
                </Link>
              </li>
              <li className="nav-item">
                <Link to="/register" onClick={() => setIsMenuOpen(false)}>
                  <button className="nav-btn register-btn">Register</button>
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