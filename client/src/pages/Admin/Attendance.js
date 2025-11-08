import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { formatDate, formatDateInput } from '../../utils/formatDate';
import './AdminPages.css';

const Attendance = () => {
  const [attendance, setAttendance] = useState([]);
  const [members, setMembers] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [filterDate, setFilterDate] = useState(formatDateInput(new Date()));
  const [formData, setFormData] = useState({
    user: '',
    userType: 'member',
    date: formatDateInput(new Date()),
    checkInTime: '',
    checkOutTime: '',
    status: 'present',
    notes: ''
  });

  useEffect(() => {
    fetchAttendance();
    fetchMembers();
    fetchTrainers();
  }, []);

  const fetchAttendance = async (date = filterDate) => {
    try {
      const { data } = await api.get(`/attendance?date=${date}`);
      setAttendance(data);
    } catch (error) {
      console.error('Error fetching attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const { data } = await api.get('/users');
      setMembers(data);
    } catch (error) {
      console.error('Error fetching members:', error);
    }
  };

  const fetchTrainers = async () => {
    try {
      const { data } = await api.get('/trainers');
      setTrainers(data);
    } catch (error) {
      console.error('Error fetching trainers:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleFilterChange = (e) => {
    setFilterDate(e.target.value);
    fetchAttendance(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/attendance', formData);
      alert('Attendance marked successfully');
      fetchAttendance();
      closeModal();
    } catch (error) {
      console.error('Error marking attendance:', error);
      alert(error.response?.data?.message || 'Failed to mark attendance');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this attendance record?')) {
      try {
        await api.delete(`/attendance/${id}`);
        alert('Attendance deleted successfully');
        fetchAttendance();
      } catch (error) {
        console.error('Error deleting attendance:', error);
        alert('Failed to delete attendance');
      }
    }
  };

  const openModal = () => {
    setFormData({
      user: '',
      userType: 'member',
      date: formatDateInput(new Date()),
      checkInTime: new Date().toTimeString().slice(0, 5),
      checkOutTime: '',
      status: 'present',
      notes: ''
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
  };

  if (loading) {
    return <div className="loading-container">Loading attendance...</div>;
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Attendance Management</h1>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <input
            type="date"
            value={filterDate}
            onChange={handleFilterChange}
            style={{ 
              padding: '10px 15px', 
              borderRadius: '8px', 
              border: '2px solid #e0e0e0',
              fontSize: '1rem'
            }}
          />
          <button className="btn-primary" onClick={openModal}>
            + Mark Attendance
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Date</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {attendance.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center' }}>No attendance records for this date</td>
              </tr>
            ) : (
              attendance.map((record) => (
                <tr key={record._id}>
                  <td>{record.user?.name || 'N/A'}</td>
                  <td style={{ textTransform: 'capitalize' }}>{record.userType}</td>
                  <td>{formatDate(record.date)}</td>
                  <td>{record.checkInTime}</td>
                  <td>{record.checkOutTime || 'N/A'}</td>
                  <td>
                    <span className={`status-badge ${record.status}`}>
                      {record.status}
                    </span>
                  </td>
                  <td>
                    <button 
                      className="btn-delete" 
                      onClick={() => handleDelete(record._id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Mark Attendance</h2>
              <button className="modal-close" onClick={closeModal}>&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>User Type *</label>
                  <select
                    name="userType"
                    value={formData.userType}
                    onChange={handleChange}
                    required
                  >
                    <option value="member">Member</option>
                    <option value="trainer">Trainer</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Select {formData.userType === 'member' ? 'Member' : 'Trainer'} *</label>
                  <select
                    name="user"
                    value={formData.user}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select...</option>
                    {formData.userType === 'member' 
                      ? members.map(member => (
                          <option key={member._id} value={member._id}>
                            {member.name}
                          </option>
                        ))
                      : trainers.map(trainer => (
                          <option key={trainer._id} value={trainer._id}>
                            {trainer.name}
                          </option>
                        ))
                    }
                  </select>
                </div>

                <div className="form-group">
                  <label>Date *</label>
                  <input
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Check-in Time *</label>
                  <input
                    type="time"
                    name="checkInTime"
                    value={formData.checkInTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Check-out Time</label>
                  <input
                    type="time"
                    name="checkOutTime"
                    value={formData.checkOutTime}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label>Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                  >
                    <option value="present">Present</option>
                    <option value="absent">Absent</option>
                    <option value="late">Late</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="3"
                  placeholder="Optional notes..."
                ></textarea>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Mark Attendance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Attendance;