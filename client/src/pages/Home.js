import React from 'react';
import { Link } from 'react-router-dom';
import './Home.css';

const Home = () => {
  return (
    <div className="home">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">Transform Your Body, Transform Your Life</h1>
          <p className="hero-subtitle">
            Achieve your fitness goals with expert trainers, flexible classes and easy online membership management.
          </p>
          <div className="hero-buttons">
            <Link to="/register">
              <button className="btn-primary">Get Started</button>
            </Link>
            <Link to="/pricing">
              <button className="btn-secondary">View Plans</button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <h2 className="section-title">Why Choose GymFit?</h2>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">🏋️</div>
            <h3>Expert Trainers</h3>
            <p>Work with certified professionals who are dedicated to your success.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">⚡</div>
            <h3>Modern Equipment</h3>
            <p>Access to the latest fitness equipment and technology.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📅</div>
            <h3>Flexible Classes</h3>
            <p>Wide variety of classes to fit your schedule and goals.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🎯</div>
            <h3>Personal Training</h3>
            <p>One-on-one sessions tailored to your specific needs.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🏆</div>
            <h3>Results Driven</h3>
            <p>Track your plan, classes and attendance and stay on top of your goals.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">💰</div>
            <h3>Affordable Plans</h3>
            <p>Flexible membership options to fit any budget.</p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <h2>Ready to Start Your Fitness Journey?</h2>
        <p>Create your free account, pick a plan and book your first class today.</p>
        <Link to="/register">
          <button className="btn-cta">Join Now</button>
        </Link>
      </section>
    </div>
  );
};

export default Home;