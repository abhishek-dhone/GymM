import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api/api';
import DashboardStats from '../../components/DashboardStats';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency } from '../../utils/formatDate';
import './Dashboard.css';

// One entry per statistics endpoint. They are loaded in parallel and independently.
const SOURCES = [
  { key: 'members', url: '/users/stats/overview' },
  { key: 'trainers', url: '/trainers/stats/overview' },
  { key: 'classes', url: '/classes/stats/overview' },
  { key: 'plans', url: '/plans/stats/overview' },
  { key: 'attendance', url: '/attendance/stats/overview' },
  { key: 'messages', url: '/contact/stats/overview' }
];

const Dashboard = () => {
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardStats = useCallback(async () => {
    setLoading(true);
    setError('');

    // allSettled: if ONE endpoint fails the others still show (Promise.all would fail everything)
    const results = await Promise.allSettled(SOURCES.map((source) => api.get(source.url)));

    const next = {};
    let failures = 0;
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') next[SOURCES[index].key] = result.value.data;
      else failures += 1;
    });

    if (failures === SOURCES.length) {
      setError(getErrorMessage(results[0].reason, 'Could not load the dashboard.'));
    } else if (failures > 0) {
      toast.error('Some statistics could not be loaded.', { id: 'partial-stats' });
    }

    setStats(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  if (loading) return <LoadingState text="Loading dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={fetchDashboardStats} />;

  const { members = {}, trainers = {}, classes = {}, plans = {}, attendance = {}, messages = {} } = stats;

  const dashboardStats = [
    { icon: '👥', value: members.totalMembers || 0, label: 'Total Members', color: '#3498db' },
    { icon: '✅', value: members.activeMembers || 0, label: 'Active Members', color: '#2ecc71' },
    { icon: '🏋️', value: trainers.totalTrainers || 0, label: 'Total Trainers', color: '#9b59b6' },
    { icon: '📚', value: classes.totalClasses || 0, label: 'Total Classes', color: '#e74c3c' },
    { icon: '💳', value: plans.activePlans || 0, label: 'Active Plans', color: '#f39c12' },
    { icon: '📊', value: attendance.todayTotal || 0, label: 'Today Attendance', color: '#1abc9c' },
    { icon: '💰', value: formatCurrency(plans.totalRevenue), label: 'Total Revenue', color: '#16a085' },
    { icon: '✉️', value: messages.unread || 0, label: 'Unread Messages', color: '#e67e22' }
  ];

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <h1>Admin Dashboard</h1>
        <p>Welcome back! Here's what's happening with your gym today.</p>
      </div>

      <DashboardStats stats={dashboardStats} />

      <div className="dashboard-grid">
        <div className="dashboard-card">
          <div className="card-header">
            <h3>Quick Actions</h3>
          </div>
          <div className="quick-actions">
            <Link to="/admin/members" className="action-btn">
              <span className="action-icon">👥</span>
              <span>Manage Members</span>
            </Link>
            <Link to="/admin/trainers" className="action-btn">
              <span className="action-icon">🏋️</span>
              <span>Manage Trainers</span>
            </Link>
            <Link to="/admin/classes" className="action-btn">
              <span className="action-icon">📚</span>
              <span>Manage Classes</span>
            </Link>
            <Link to="/admin/plans" className="action-btn">
              <span className="action-icon">💳</span>
              <span>Manage Plans</span>
            </Link>
            <Link to="/admin/attendance" className="action-btn">
              <span className="action-icon">📊</span>
              <span>Mark Attendance</span>
            </Link>
            <Link to="/admin/messages" className="action-btn">
              <span className="action-icon">✉️</span>
              <span>Messages</span>
            </Link>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="card-header">
            <h3>Today's Summary</h3>
          </div>
          <div className="summary-list">
            <div className="summary-item">
              <span className="summary-label">Members Present:</span>
              <span className="summary-value">{attendance.todayMembers || 0}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Trainers Present:</span>
              <span className="summary-value">{attendance.todayTrainers || 0}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Active Classes:</span>
              <span className="summary-value">{classes.activeClasses || 0}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Monthly Attendance:</span>
              <span className="summary-value">{attendance.monthlyTotal || 0}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="dashboard-card">
        <div className="card-header">
          <h3>Member Statistics</h3>
        </div>
        <div className="stats-details">
          <div className="stat-detail-item">
            <div className="stat-detail-label">Total Members</div>
            <div className="stat-detail-value" style={{ color: '#3498db' }}>
              {members.totalMembers || 0}
            </div>
          </div>
          <div className="stat-detail-item">
            <div className="stat-detail-label">Active</div>
            <div className="stat-detail-value" style={{ color: '#2ecc71' }}>
              {members.activeMembers || 0}
            </div>
          </div>
          <div className="stat-detail-item">
            <div className="stat-detail-label">Inactive</div>
            <div className="stat-detail-value" style={{ color: '#e74c3c' }}>
              {members.inactiveMembers || 0}
            </div>
          </div>
          <div className="stat-detail-item">
            <div className="stat-detail-label">Expired</div>
            <div className="stat-detail-value" style={{ color: '#f39c12' }}>
              {members.expiredMembers || 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
