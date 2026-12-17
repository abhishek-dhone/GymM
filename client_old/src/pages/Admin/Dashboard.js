import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/api';
import DashboardStats from '../../components/DashboardStats';
import './Dashboard.css';

const Dashboard = () => {
  const [stats, setStats] = useState({
    members: { total: 0, active: 0, inactive: 0 },
    trainers: { total: 0, active: 0, inactive: 0 },
    classes: { total: 0, active: 0 },
    plans: { total: 0, active: 0 },
    attendance: { today: 0, todayMembers: 0, todayTrainers: 0 }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      const [membersRes, trainersRes, classesRes, plansRes, attendanceRes] = await Promise.all([
        api.get('/users/stats/overview'),
        api.get('/trainers/stats/overview'),
        api.get('/classes/stats/overview'),
        api.get('/plans/stats/overview'),
        api.get('/attendance/stats/overview')
      ]);

      setStats({
        members: membersRes.data,
        trainers: trainersRes.data,
        classes: classesRes.data,
        plans: plansRes.data,
        attendance: attendanceRes.data
      });
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const dashboardStats = [
    {
      icon: '👥',
      value: stats.members.totalMembers || 0,
      label: 'Total Members',
      color: '#3498db'
    },
    {
      icon: '✅',
      value: stats.members.activeMembers || 0,
      label: 'Active Members',
      color: '#2ecc71'
    },
    {
      icon: '🏋️',
      value: stats.trainers.totalTrainers || 0,
      label: 'Total Trainers',
      color: '#9b59b6'
    },
    {
      icon: '📚',
      value: stats.classes.totalClasses || 0,
      label: 'Total Classes',
      color: '#e74c3c'
    },
    {
      icon: '💳',
      value: stats.plans.totalPlans || 0,
      label: 'Active Plans',
      color: '#f39c12'
    },
    {
      icon: '📊',
      value: stats.attendance.todayTotal || 0,
      label: 'Today Attendance',
      color: '#1abc9c'
    }
  ];

  if (loading) {
    return <div className="loading-container">Loading dashboard...</div>;
  }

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
          </div>
        </div>

        <div className="dashboard-card">
          <div className="card-header">
            <h3>Today's Summary</h3>
          </div>
          <div className="summary-list">
            <div className="summary-item">
              <span className="summary-label">Members Present:</span>
              <span className="summary-value">{stats.attendance.todayMembers || 0}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Trainers Present:</span>
              <span className="summary-value">{stats.attendance.todayTrainers || 0}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Active Classes:</span>
              <span className="summary-value">{stats.classes.activeClasses || 0}</span>
            </div>
            <div className="summary-item">
              <span className="summary-label">Monthly Attendance:</span>
              <span className="summary-value">{stats.attendance.monthlyTotal || 0}</span>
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
              {stats.members.totalMembers || 0}
            </div>
          </div>
          <div className="stat-detail-item">
            <div className="stat-detail-label">Active Members</div>
            <div className="stat-detail-value" style={{ color: '#2ecc71' }}>
              {stats.members.activeMembers || 0}
            </div>
          </div>
          <div className="stat-detail-item">
            <div className="stat-detail-label">Inactive Members</div>
            <div className="stat-detail-value" style={{ color: '#e74c3c' }}>
              {stats.members.inactiveMembers || 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;