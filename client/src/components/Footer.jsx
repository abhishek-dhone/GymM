import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

// Only links to pages that really exist. (Before: 15 links pointed to "#".)
const Footer = () => {
  const quickLinks = [
    { label: 'Home', to: '/' },
    { label: 'About Us', to: '/about' },
    { label: 'Membership Plans', to: '/pricing' },
    { label: 'Contact', to: '/contact' }
  ];

  const accountLinks = [
    { label: 'Login', to: '/login' },
    { label: 'Register', to: '/register' }
  ];

  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-column">
          <div className="footer-brand">
            <span className="footer-icon">🏋️</span>
            <h3>GymFit</h3>
          </div>
          <p className="footer-description">
            Transform your body, transform your life. Book classes, manage your membership and
            track your fitness journey in one place.
          </p>
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">Quick Links</h4>
          <ul className="footer-links">
            {quickLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to}>› {link.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">Account</h4>
          <ul className="footer-links">
            {accountLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to}>› {link.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-column">
          <h4 className="footer-heading">Contact Info</h4>
          <div className="contact-info">
            <div className="contact-item">
              <span className="contact-icon">📍</span>
              <div>
                <p>123 Fitness Street</p>
                <p>Pune, Maharashtra 411001</p>
              </div>
            </div>
            <div className="contact-item">
              <span className="contact-icon">📞</span>
              <p>+91 1234567890</p>
            </div>
            <div className="contact-item">
              <span className="contact-icon">✉️</span>
              <p>info@gymfit.com</p>
            </div>
            <div className="contact-item">
              <span className="contact-icon">🕐</span>
              <div>
                <p>Mon-Sat: 6AM - 10PM</p>
                <p>Sunday: 7AM - 9PM</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <p className="copyright">
          © {new Date().getFullYear()} GymFit. A portfolio project: gym details are fictional.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
