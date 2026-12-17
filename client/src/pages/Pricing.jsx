import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/api';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/errors';
import { LoadingState, ErrorState } from '../components/StateViews';
import './Pricing.css';

const Pricing = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { isAuthenticated, isMember, isAdmin } = useAuth();

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/plans');
      setPlans(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load the plans.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  if (loading) return <LoadingState text="Loading plans..." />;
  if (error) return <ErrorState message={error} onRetry={fetchPlans} />;

  // Members buy from their dashboard, guests register first, admins just browse.
  const renderAction = (plan) => {
    if (plan.currentMembers >= plan.maxMembers) {
      return (
        <button className="plan-btn" disabled>
          Sold out
        </button>
      );
    }
    if (isAdmin) return null;
    if (isAuthenticated && isMember) {
      return (
        <Link to="/member/dashboard">
          <button className="plan-btn">Buy from your dashboard</button>
        </Link>
      );
    }
    return (
      <Link to="/register">
        <button className="plan-btn">Get Started</button>
      </Link>
    );
  };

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
                {plan.discount > 0 && <div className="discount-badge">{plan.discount}% OFF</div>}
                <h3>{plan.name}</h3>
                <div className="plan-price">
                  {plan.discount > 0 && <span className="original-price">₹{plan.price}</span>}
                  <span className="current-price">₹{Math.round(plan.discountedPrice ?? plan.price)}</span>
                  <span className="duration">
                    /{plan.duration} month{plan.duration > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="plan-description">{plan.description}</p>

                {plan.features && plan.features.length > 0 && (
                  <div className="plan-features">
                    <h4>Features:</h4>
                    <ul>
                      {plan.features.map((feature, index) => (
                        <li key={index}>✓ {feature}</li>
                      ))}
                    </ul>
                  </div>
                )}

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

                {renderAction(plan)}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default Pricing;
