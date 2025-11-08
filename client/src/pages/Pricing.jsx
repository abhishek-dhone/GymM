import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/api';
import './Pricing.css';

const Pricing = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const { data } = await api.get('/plans');
      setPlans(data);
    } catch (error) {
      console.error('Error fetching plans:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading plans...</div>;
  }

  return (
    <div className="pricing">
      <section className="pricing-hero">
        <h1>Choose Your Plan</h1>
        <p>Flexible membership options to fit your lifestyle and budget</p>
      </section>

      <section className="pricing-content">
        <div className="plans-grid">
          {plans.length === 0 ? (
            <p className="no-plans">No plans available at the moment.</p>
          ) : (
            plans.map((plan) => (
              <div key={plan._id} className={`plan-card ${plan.membershipType}`}>
                {plan.discount > 0 && (
                  <div className="discount-badge">{plan.discount}% OFF</div>
                )}
                <h3>{plan.name}</h3>
                <div className="plan-price">
                  {plan.discount > 0 && (
                    <span className="original-price">₹{plan.price}</span>
                  )}
                  <span className="current-price">
                    ₹{plan.discount > 0 
                      ? (plan.price - (plan.price * plan.discount / 100)).toFixed(0)
                      : plan.price}
                  </span>
                  <span className="duration">/{plan.duration} month{plan.duration > 1 ? 's' : ''}</span>
                </div>
                <p className="plan-description">{plan.description}</p>
                
                <div className="plan-features">
                  <h4>Features:</h4>
                  <ul>
                    {plan.features && plan.features.map((feature, index) => (
                      <li key={index}>✓ {feature}</li>
                    ))}
                  </ul>
                </div>

                {plan.benefits && plan.benefits.length > 0 && (
                  <div className="plan-benefits">
                    <h4>Benefits:</h4>
                    <ul>
                      {plan.benefits.map((benefit, index) => (
                        <li key={index}>★ {benefit}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <Link to="/register">
                  <button className="plan-btn">Get Started</button>
                </Link>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default Pricing;