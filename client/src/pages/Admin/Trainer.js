import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import toast from 'react-hot-toast';
import { useConfirm } from '../../components/ConfirmProvider';
import { getErrorMessage } from '../../utils/errors';
import { LoadingState, ErrorState } from '../../components/StateViews';
import './AdminPages.css';

const Trainers = () => {
  const confirm = useConfirm();
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    specialization: '',
    experience: 0,
    certifications: '',
    bio: '',
    availability: 'full-time',
    salary: 0,
    status: 'active'
  });

  useEffect(() => {
    fetchTrainers();
  }, []);

  const fetchTrainers = async () => {
    setLoadError('');
    try {
      const { data } = await api.get('/trainers');
      setTrainers(data);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Could not load data.'));
      toast.error(getErrorMessage(error, 'Could not load trainers.'), { id: 'load-error' });
      toast.error('Failed to fetch trainers');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const dataToSend = {
        ...formData,
        certifications: formData.certifications.split(',').map(c => c.trim()).filter(c => c)
      };

      if (editingTrainer) {
        await api.put(`/trainers/${editingTrainer._id}`, dataToSend);
        toast.success('Trainer updated successfully');
      } else {
        await api.post('/trainers', dataToSend);
        toast.success('Trainer created successfully');
      }
      fetchTrainers();
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save trainer'));
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete trainer?',
      message: 'A trainer who still teaches classes cannot be deleted. Reassign or delete those classes first.',
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/trainers/${id}`);
      toast.success('Trainer deleted successfully');
      fetchTrainers();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete trainer'));
    }
  };

  const openModal = (trainer = null) => {
    if (trainer) {
      setEditingTrainer(trainer);
      setFormData({
        name: trainer.name,
        email: trainer.email,
        phone: trainer.phone,
        specialization: trainer.specialization,
        experience: trainer.experience,
        certifications: trainer.certifications?.join(', ') || '',
        bio: trainer.bio || '',
        availability: trainer.availability,
        salary: trainer.salary || 0,
        status: trainer.status || 'active'
      });
    } else {
      setEditingTrainer(null);
      setFormData({
        name: '',
        email: '',
        phone: '',
        specialization: '',
        experience: 0,
        certifications: '',
        bio: '',
        availability: 'full-time',
        salary: 0,
        status: 'active'
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingTrainer(null);
  };

  if (loading) {
    return <LoadingState text="Loading trainers..." />;
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => {
          setLoading(true);
          fetchTrainers();
        }}
      />
    );
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Trainers Management</h1>
        <button className="btn-primary" onClick={() => openModal()}>
          + Add New Trainer
        </button>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Specialization</th>
              <th>Experience</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {trainers.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center' }}>No trainers found</td>
              </tr>
            ) : (
              trainers.map((trainer) => (
                <tr key={trainer._id}>
                  <td>{trainer.name}</td>
                  <td>{trainer.email}</td>
                  <td>{trainer.phone}</td>
                  <td>{trainer.specialization}</td>
                  <td>{trainer.experience} years</td>
                  <td>
                    <span className={`status-badge ${trainer.status}`}>
                      {trainer.status}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button 
                        className="btn-edit" 
                        onClick={() => openModal(trainer)}
                      >
                        Edit
                      </button>
                      <button 
                        className="btn-delete" 
                        onClick={() => handleDelete(trainer._id)}
                      >
                        Delete
                      </button>
                    </div>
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
              <h2>{editingTrainer ? 'Edit Trainer' : 'Add New Trainer'}</h2>
              <button className="modal-close" onClick={closeModal}>&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Phone *</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Specialization *</label>
                  <input
                    type="text"
                    name="specialization"
                    value={formData.specialization}
                    onChange={handleChange}
                    required
                    placeholder="e.g., Weight Training"
                  />
                </div>

                <div className="form-group">
                  <label>Experience (years) *</label>
                  <input
                    type="number"
                    name="experience"
                    value={formData.experience}
                    onChange={handleChange}
                    required
                    min="0"
                  />
                </div>

                <div className="form-group">
                  <label>Availability</label>
                  <select
                    name="availability"
                    value={formData.availability}
                    onChange={handleChange}
                  >
                    <option value="morning">Morning</option>
                    <option value="evening">Evening</option>
                    <option value="full-time">Full-time</option>
                    <option value="part-time">Part-time</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Salary</label>
                  <input
                    type="number"
                    name="salary"
                    value={formData.salary}
                    onChange={handleChange}
                    min="0"
                  />
                </div>
                {editingTrainer && (
                  <div className="form-group">
                    <label>Status</label>
                    <select name="status" value={formData.status} onChange={handleChange}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Certifications (comma separated)</label>
                <input
                  type="text"
                  name="certifications"
                  value={formData.certifications}
                  onChange={handleChange}
                  placeholder="e.g., ACE Certified, NASM CPT"
                />
              </div>

              <div className="form-group">
                <label>Bio</label>
                <textarea
                  name="bio"
                  value={formData.bio}
                  onChange={handleChange}
                  rows="4"
                  placeholder="Tell us about this trainer..."
                ></textarea>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingTrainer ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Trainers;