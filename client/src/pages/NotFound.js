import React from 'react';
import { Link } from 'react-router-dom';
import './NotFound.css';

const NotFound = () => (
  <div className="not-found">
    <h1>404</h1>
    <h2>Page not found</h2>
    <p>The page you are looking for doesn't exist or has been moved.</p>
    <Link to="/" className="not-found-btn">
      Back to home
    </Link>
  </div>
);

export default NotFound;
