import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import { formatDate } from "../../utils/formatDate";
import "./MemberDashboard.css";

const MemberDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    fetchAvailablePlans();
    fetchAvailableClasses();
  }, []);

  // const fetchDashboardData = async () => {
  //   try {
  //     console.log('🔄 Fetching dashboard data...');
  //     const { data } = await api.get('/member/dashboard');
  //     console.log('✅ Dashboard Data Received:', data);
  //     console.log('👤 User:', data?.user);
  //     console.log('👨‍🏫 Assigned Trainer:', data?.user?.assignedTrainer);
  //     console.log('📚 Assigned Classes:', data?.user?.assignedClasses);
  //     console.log('💳 Assigned Plan:', data?.user?.assignedPlan);
  //     console.log('📋 Purchased Plans:', data?.user?.purchasedPlans);
  //     console.log('🎫 Purchased Classes:', data?.user?.purchasedClasses);
  //     setDashboardData(data);
  //   } catch (error) {
  //     console.error('❌ Error fetching dashboard data:', error);
  //     console.error('Error details:', error.response?.data);
  //     alert('Failed to load dashboard. Please check console for details.');
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const fetchDashboardData = async () => {
    try {
      // Debug: Check if token exists
      const token = localStorage.getItem("token");
      console.log("🔑 Token exists:", !!token);
      console.log("🔑 Token preview:", token?.substring(0, 20) + "...");

      const { data } = await api.get("/member/dashboard");
      console.log("✅ Dashboard Data Received:", data);
      setDashboardData(data);
    } catch (error) {
      console.error("❌ Error fetching dashboard data:", error);
      console.error("❌ Status Code:", error.response?.status);
      console.error("❌ Error Message:", error.response?.data?.message);
      console.error("❌ Full Response:", error.response?.data);

      // If 403, likely auth issue
      if (error.response?.status === 403) {
        alert("Authentication failed. Please log in again.");
        // Optionally redirect to login
        // window.location.href = '/login';
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailablePlans = async () => {
    try {
      const { data } = await api.get("/plans");
      setPlans(data);
    } catch (error) {
      console.error("Error fetching plans:", error);
    }
  };

  const fetchAvailableClasses = async () => {
    try {
      const { data } = await api.get("/classes");
      setClasses(data);
    } catch (error) {
      console.error("Error fetching classes:", error);
    }
  };

  const handlePurchasePlan = async (planId) => {
    if (window.confirm("Are you sure you want to purchase this plan?")) {
      try {
        await api.post("/member/purchase-plan", { planId });
        alert("Plan purchased successfully!");
        fetchDashboardData();
      } catch (error) {
        console.error("Error purchasing plan:", error);
        alert(error.response?.data?.message || "Failed to purchase plan");
      }
    }
  };

  const handleEnrollClass = async (classId) => {
    if (window.confirm("Are you sure you want to enroll in this class?")) {
      try {
        await api.post("/member/purchase-class", { classId });
        alert("Enrolled in class successfully!");
        fetchDashboardData();
      } catch (error) {
        console.error("Error enrolling in class:", error);
        alert(error.response?.data?.message || "Failed to enroll in class");
      }
    }
  };

  if (loading) {
    return <div className="loading-container">Loading dashboard...</div>;
  }

  return (
    <div className="member-dashboard">
      <div className="dashboard-header">
        <h1>Welcome, {dashboardData?.user?.name}!</h1>
        <p>Track your fitness journey and manage your memberships</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">💳</div>
          <div className="stat-info">
            <h3>{dashboardData?.user?.purchasedPlans?.length || 0}</h3>
            <p>Total Plans</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📚</div>
          <div className="stat-info">
            <h3>{dashboardData?.user?.assignedClasses?.length || 0}</h3>
            <p>Enrolled Classes</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">
            {dashboardData?.user?.membershipStatus === "active" ? "✅" : "⏸️"}
          </div>
          <div className="stat-info">
            <h3 style={{ textTransform: "capitalize" }}>
              {dashboardData?.user?.membershipStatus || "Inactive"}
            </h3>
            <p>Membership Status</p>
          </div>
        </div>
      </div>

      {/* Assigned Trainer Section */}
      {dashboardData?.user?.assignedTrainer && (
        <div className="section-card">
          <h2>👨‍🏫 Your Personal Trainer</h2>
          <div className="trainer-card">
            <div className="trainer-info">
              <h3>{dashboardData.user.assignedTrainer.name}</h3>
              <p>
                <strong>Specialization:</strong>{" "}
                {dashboardData.user.assignedTrainer.specialization}
              </p>
              <p>
                <strong>Experience:</strong>{" "}
                {dashboardData.user.assignedTrainer.experience} years
              </p>
              {dashboardData.user.assignedTrainer.phone && (
                <p>
                  <strong>Phone:</strong>{" "}
                  {dashboardData.user.assignedTrainer.phone}
                </p>
              )}
              {dashboardData.user.assignedTrainer.email && (
                <p>
                  <strong>Email:</strong>{" "}
                  {dashboardData.user.assignedTrainer.email}
                </p>
              )}
              {dashboardData.user.assignedTrainer.bio && (
                <p style={{ marginTop: "15px", fontStyle: "italic" }}>
                  {dashboardData.user.assignedTrainer.bio}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Current Active Plan */}
      {dashboardData?.user?.assignedPlan && (
        <div className="section-card">
          <h2>💎 Current Active Plan</h2>
          <div className="current-plan-card">
            <div className="plan-badge">ACTIVE</div>
            <h3>{dashboardData.user.assignedPlan.name}</h3>
            <p className="plan-desc">
              {dashboardData.user.assignedPlan.description}
            </p>
            <div className="plan-info-grid">
              <div className="plan-info-item">
                <span className="info-label">Duration</span>
                <span className="info-value">
                  {dashboardData.user.assignedPlan.duration} months
                </span>
              </div>
              <div className="plan-info-item">
                <span className="info-label">Price</span>
                <span className="info-value">
                  ₹{dashboardData.user.assignedPlan.price}
                </span>
              </div>
              <div className="plan-info-item">
                <span className="info-label">Type</span>
                <span
                  className="info-value"
                  style={{ textTransform: "capitalize" }}
                >
                  {dashboardData.user.assignedPlan.membershipType}
                </span>
              </div>
            </div>
            {dashboardData.user.assignedPlan.features &&
              dashboardData.user.assignedPlan.features.length > 0 && (
                <div className="plan-features-list">
                  <h4>Features:</h4>
                  <ul>
                    {dashboardData.user.assignedPlan.features.map(
                      (feature, index) => (
                        <li key={index}>✓ {feature}</li>
                      )
                    )}
                  </ul>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Purchased Plans History */}
      <div className="section-card">
        <h2>📋 My Plans History</h2>
        {dashboardData?.user?.purchasedPlans?.length > 0 ? (
          <div className="plans-list">
            {dashboardData.user.purchasedPlans.map((purchase, index) => (
              <div key={index} className="plan-item">
                <div className="plan-header">
                  <h3>{purchase.plan?.name || "Plan Name"}</h3>
                  <span className={`status-badge ${purchase.status}`}>
                    {purchase.status}
                  </span>
                </div>
                <p>
                  {purchase.plan?.description || "No description available"}
                </p>
                <div className="plan-details">
                  <span>📅 Purchased: {formatDate(purchase.purchaseDate)}</span>
                  <span>📅 Expires: {formatDate(purchase.expiryDate)}</span>
                  <span>💰 Price: ₹{purchase.plan?.price || "N/A"}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-message">
            You haven't purchased any plans yet. Check out our available plans
            below!
          </p>
        )}
      </div>

      {/* My Enrolled Classes */}
      <div className="section-card">
        <h2>📚 My Enrolled Classes</h2>
        {dashboardData?.user?.assignedClasses?.length > 0 ? (
          <div className="classes-grid">
            {dashboardData.user.assignedClasses.map((cls) => (
              <div key={cls._id} className="class-card">
                <div className="class-badge">{cls.category || "General"}</div>
                <h3>{cls.name}</h3>
                <p>{cls.description}</p>
                <div className="class-info">
                  <span>🏋️ Trainer: {cls.trainer?.name || "TBA"}</span>
                  <span>📅 {cls.schedule?.day || "Day TBA"}</span>
                  <span>
                    ⏰ {cls.schedule?.startTime || "Time TBA"} -{" "}
                    {cls.schedule?.endTime || ""}
                  </span>
                  <span>⏱️ Duration: {cls.duration} minutes</span>
                  <span>📊 Level: {cls.difficulty || "All levels"}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-message">
            You haven't enrolled in any classes yet. Browse available classes
            below!
          </p>
        )}
      </div>

      {/* Purchased Classes History */}
      {dashboardData?.user?.purchasedClasses?.length > 0 && (
        <div className="section-card">
          <h2>🎫 Class Purchase History</h2>
          <div className="purchase-history">
            {dashboardData.user.purchasedClasses.map((purchase, index) => (
              <div key={index} className="purchase-item">
                <div className="purchase-info">
                  <h4>{purchase.class?.name || "Class Name"}</h4>
                  <span>Enrolled on: {formatDate(purchase.purchaseDate)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Available Plans */}
      <div className="section-card">
        <h2>🛒 Available Plans to Purchase</h2>
        <div className="available-plans">
          {plans.slice(0, 3).map((plan) => (
            <div key={plan._id} className="available-plan-card">
              {plan.discount > 0 && (
                <div className="discount-badge">{plan.discount}% OFF</div>
              )}
              <h3>{plan.name}</h3>
              <div className="plan-price">
                {plan.discount > 0 && (
                  <span className="original-price">₹{plan.price}</span>
                )}
                <span className="current-price">
                  ₹
                  {plan.discount > 0
                    ? (plan.price - (plan.price * plan.discount) / 100).toFixed(
                        0
                      )
                    : plan.price}
                </span>
                <span className="duration-text">/{plan.duration} month(s)</span>
              </div>
              <p>{plan.description}</p>
              <button
                className="btn-purchase"
                onClick={() => handlePurchasePlan(plan._id)}
              >
                Purchase Plan
              </button>
            </div>
          ))}
        </div>
        <Link to="/pricing" className="view-all-link">
          View All Plans →
        </Link>
      </div>

      {/* Available Classes */}
      <div className="section-card">
        <h2>🎯 Available Classes to Enroll</h2>
        <div className="available-classes">
          {classes.slice(0, 3).map((cls) => (
            <div key={cls._id} className="available-class-card">
              <div className="class-category-badge">
                {cls.category || "General"}
              </div>
              <h3>{cls.name}</h3>
              <p>{cls.description}</p>
              <div className="class-meta">
                <span>💰 ₹{cls.price}</span>
                <span>
                  📅 {cls.schedule?.day} {cls.schedule?.startTime}
                </span>
                <span>
                  👥 {cls.enrolledMembers?.length || 0}/{cls.capacity}
                </span>
              </div>
              <button
                className="btn-enroll"
                onClick={() => handleEnrollClass(cls._id)}
                disabled={cls.enrolledMembers?.length >= cls.capacity}
              >
                {cls.enrolledMembers?.length >= cls.capacity
                  ? "Class Full"
                  : "Enroll Now"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MemberDashboard;
