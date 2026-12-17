import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../../api/api";
import { useConfirm } from "../../components/ConfirmProvider";
import { LoadingState, ErrorState } from "../../components/StateViews";
import { getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/formatDate";
import "./MemberDashboard.css";

const MemberDashboard = () => {
  const confirm = useConfirm();
  const [dashboardData, setDashboardData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null); // plan/class being bought right now (prevents double clicks)

  const fetchAll = useCallback(async () => {
    setError("");
    try {
      // three independent requests, sent at the same time
      const [dashboard, plansRes, classesRes] = await Promise.all([
        api.get("/member/dashboard"),
        api.get("/plans"),
        api.get("/classes"),
      ]);
      setDashboardData(dashboard.data);
      setPlans(plansRes.data);
      setClasses(classesRes.data);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const user = dashboardData?.user;
  const activePurchase = user?.purchasedPlans?.find((p) => p.status === "active");
  const enrolledIds = new Set((user?.assignedClasses || []).map((c) => c._id));
  const priceOf = (plan) => Math.round(plan.discountedPrice ?? plan.price);

  const handlePurchasePlan = async (plan) => {
    const ok = await confirm({
      title: `Buy the ${plan.name} plan?`,
      message: `₹${priceOf(plan)} for ${plan.duration} month(s). This is a demo, so no real payment is taken.`,
      confirmText: "Buy plan",
    });
    if (!ok) return;
    setBusyId(plan._id);
    try {
      await api.post("/member/purchase-plan", { planId: plan._id });
      toast.success(`${plan.name} plan purchased!`);
      await fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to purchase plan"));
    } finally {
      setBusyId(null);
    }
  };

  const handleEnrollClass = async (cls) => {
    const ok = await confirm({
      title: `Enroll in ${cls.name}?`,
      message: `${cls.schedule?.day} at ${cls.schedule?.startTime}. Price: ₹${cls.price}.`,
      confirmText: "Enroll",
    });
    if (!ok) return;
    setBusyId(cls._id);
    try {
      await api.post("/member/purchase-class", { classId: cls._id });
      toast.success(`Enrolled in ${cls.name}!`);
      await fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to enroll in class"));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelClass = async (cls) => {
    const ok = await confirm({
      title: `Cancel your enrolment in ${cls.name}?`,
      message: "Your seat will be released for other members.",
      confirmText: "Cancel enrolment",
      cancelText: "Keep it",
      danger: true,
    });
    if (!ok) return;
    setBusyId(cls._id);
    try {
      await api.delete(`/member/classes/${cls._id}`);
      toast.success("Enrolment cancelled");
      await fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel enrolment"));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <LoadingState text="Loading your dashboard..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchAll} />;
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
            <p>
              Membership Status
              {activePurchase && ` · ${dashboardData.stats.daysRemaining} days left`}
            </p>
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
                  <span>💰 Paid: ₹{purchase.pricePaid ?? purchase.plan?.price ?? "N/A"}</span>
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
                <button
                  className="btn-enroll"
                  style={{ background: "#e74c3c", marginTop: "12px" }}
                  onClick={() => handleCancelClass(cls)}
                  disabled={busyId === cls._id}
                >
                  Cancel enrolment
                </button>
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
          {plans.map((plan) => (
            <div key={plan._id} className="available-plan-card">
              {plan.discount > 0 && (
                <div className="discount-badge">{plan.discount}% OFF</div>
              )}
              <h3>{plan.name}</h3>
              <div className="plan-price">
                {plan.discount > 0 && (
                  <span className="original-price">₹{plan.price}</span>
                )}
                <span className="current-price">₹{priceOf(plan)}</span>
                <span className="duration-text">/{plan.duration} month(s)</span>
              </div>
              <p>{plan.description}</p>
              <button
                className="btn-purchase"
                onClick={() => handlePurchasePlan(plan)}
                disabled={
                  busyId === plan._id ||
                  Boolean(activePurchase) ||
                  plan.currentMembers >= plan.maxMembers
                }
              >
                {plan.currentMembers >= plan.maxMembers
                  ? "Sold out"
                  : activePurchase
                  ? "You have an active plan"
                  : busyId === plan._id
                  ? "Processing..."
                  : "Purchase Plan"}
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
          {classes.map((cls) => (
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
                  👥 {cls.availableSlots ?? Math.max(cls.capacity - (cls.enrolledMembers?.length || 0), 0)} seats left
                </span>
              </div>
              <button
                className="btn-enroll"
                onClick={() => handleEnrollClass(cls)}
                disabled={
                  busyId === cls._id ||
                  enrolledIds.has(cls._id) ||
                  (cls.availableSlots ?? 1) <= 0
                }
              >
                {enrolledIds.has(cls._id)
                  ? "✓ Enrolled"
                  : (cls.availableSlots ?? 1) <= 0
                  ? "Class Full"
                  : busyId === cls._id
                  ? "Processing..."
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
