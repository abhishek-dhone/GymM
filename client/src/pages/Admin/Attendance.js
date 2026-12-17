import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import toast from 'react-hot-toast';
import { useConfirm } from '../../components/ConfirmProvider';
import { getErrorMessage } from '../../utils/errors';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { formatDate, formatDateInput, formatDateKey } from '../../utils/formatDate';
import './AdminPages.css';

const Attendance = () => {
  const confirm = useConfirm();
  const [attendance, setAttendance] = useState([]);
  const [members, setMembers] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAttendance = async (date = filterDate) => {
    setLoadError('');
    try {
      const { data } = await api.get(`/attendance?date=${date}`);
      setAttendance(data);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Could not load data.'));
      toast.error(getErrorMessage(error, 'Could not load attendance.'), { id: 'load-error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const { data } = await api.get('/users');
      setMembers(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load members.'), { id: 'load-error' });
    }
  };

  const fetchTrainers = async () => {
    try {
      const { data } = await api.get('/trainers');
      setTrainers(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load trainers.'), { id: 'load-error' });
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'userType' ? { user: '' } : {})
    }));
  };

  const handleFilterChange = (e) => {
    setFilterDate(e.target.value);
    fetchAttendance(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/attendance', {
        ...formData,
        checkOutTime: formData.checkOutTime || undefined,
        notes: formData.notes || undefined
      });
      toast.success('Attendance marked successfully');
      fetchAttendance();
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to mark attendance'));
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete attendance record?',
      message: 'This cannot be undone.',
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/attendance/${id}`);
      toast.success('Attendance record deleted successfully');
      fetchAttendance();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete attendance record'));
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
    return <LoadingState text="Loading attendance..." />;
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => {
          setLoading(true);
          fetchAttendance();
        }}
      />
    );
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
                  <td>{record.dateKey ? formatDateKey(record.dateKey) : formatDate(record.date)}</td>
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