import React from 'react';
import './About.css';

const About = () => {
  return (
    <div className="about">
      <section className="about-hero">
        <h1>About GymFit</h1>
        <p>Your Partner in Fitness Excellence</p>
      </section>

      <section className="about-content">
        <div className="about-section">
          <h2>Our Story</h2>
          <p>
            Founded in 2010, GymFit has been at the forefront of the fitness revolution in Pune. 
            What started as a small community gym has grown into one of the most respected fitness 
            centers in the region, serving thousands of members who have transformed their lives 
            through dedication and expert guidance.
          </p>
          <p>
            Our mission is simple: to provide a welcoming, motivating environment where everyone, 
            regardless of fitness level, can achieve their health and wellness goals. We believe 
            that fitness is not just about physical transformation but also about building confidence, 
            discipline, and a healthy lifestyle.
          </p>
        </div>

        <div className="about-section">
          <h2>Our Facilities</h2>
          <div className="facilities-grid">
            <div className="facility-item">
              <span className="facility-icon">🏋️‍♂️</span>
              <h3>Cardio Zone</h3>
              <p>State-of-the-art treadmills, ellipticals, and bikes</p>
            </div>
            <div className="facility-item">
              <span className="facility-icon">💪</span>
              <h3>Strength Training</h3>
              <p>Free weights, machines, and functional training area</p>
            </div>
            <div className="facility-item">
              <span className="facility-icon">🧘</span>
              <h3>Group Classes</h3>
              <p>Yoga, Zumba, CrossFit, Pilates, and more</p>
            </div>
            <div className="facility-item">
              <span className="facility-icon">🏊</span>
              <h3>Swimming Pool</h3>
              <p>Olympic-size pool for swimming and aqua aerobics</p>
            </div>
            <div className="facility-item">
              <span className="facility-icon">🥊</span>
              <h3>Boxing Arena</h3>
              <p>Professional boxing ring and training equipment</p>
            </div>
            <div className="facility-item">
              <span className="facility-icon">🧖</span>
              <h3>Spa & Sauna</h3>
              <p>Relax and recover in our luxury spa facilities</p>
            </div>
          </div>
        </div>

        <div className="about-section">
          <h2>Our Values</h2>
          <div className="values-list">
            <div className="value-item">
              <h3>🎯 Excellence</h3>
              <p>We strive for excellence in everything we do, from equipment to service.</p>
            </div>
            <div className="value-item">
              <h3>🤝 Community</h3>
              <p>We foster a supportive community where members motivate each other.</p>
            </div>
            <div className="value-item">
              <h3>💡 Innovation</h3>
              <p>We stay updated with the latest fitness trends and technologies.</p>
            </div>
            <div className="value-item">
              <h3>🌟 Integrity</h3>
              <p>We maintain the highest standards of honesty and professionalism.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;