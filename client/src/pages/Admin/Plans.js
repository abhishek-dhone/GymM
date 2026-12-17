import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import toast from 'react-hot-toast';
import { useConfirm } from '../../components/ConfirmProvider';
import { getErrorMessage } from '../../utils/errors';
import { LoadingState, ErrorState } from '../../components/StateViews';
import './AdminPages.css';

const Plans = () => {
  const confirm = useConfirm();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    duration: 1,
    price: 0,
    features: '',
    membershipType: 'basic',
    discount: 0,
    benefits: '',
    maxMembers: 100,
    status: 'active'
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    setLoadError('');
    try {
      const { data } = await api.get('/plans/admin/all');
      setPlans(data);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Could not load data.'));
      toast.error(getErrorMessage(error, 'Could not load plans.'), { id: 'load-error' });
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
        features: formData.features.split('\n').filter(f => f.trim()),
        benefits: formData.benefits.split('\n').filter(b => b.trim())
      };

      if (editingPlan) {
        await api.put(`/plans/${editingPlan._id}`, dataToSend);
        toast.success('Plan updated successfully');
      } else {
        await api.post('/plans', dataToSend);
        toast.success('Plan created successfully');
      }
      fetchPlans();
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save plan'));
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete plan?',
      message: 'Plans that members have already bought cannot be deleted. Set them to inactive instead.',
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/plans/${id}`);
      toast.success('Plan deleted successfully');
      fetchPlans();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete plan'));
    }
  };

  const openModal = (plan = null) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        name: plan.name,
        description: plan.description,
        duration: plan.duration,
        price: plan.price,
        features: plan.features?.join('\n') || '',
        membershipType: plan.membershipType,
        discount: plan.discount,
        benefits: plan.benefits?.join('\n') || '',
        maxMembers: plan.maxMembers,
        status: plan.status || 'active'
      });
    } else {
      setEditingPlan(null);
      setFormData({
        name: '',
        description: '',
        duration: 1,
        price: 0,
        features: '',
        membershipType: 'basic',
        discount: 0,
        benefits: '',
        maxMembers: 100,
        status: 'active'
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingPlan(null);
  };

  if (loading) {
    return <LoadingState text="Loading plans..." />;
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => {
          setLoading(true);
          fetchPlans();
        }}
      />
    );
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Plans Management</h1>
        <button className="btn-primary" onClick={() => openModal()}>
          + Add New Plan
        </button>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Duration</th>
              <th>Price</th>
              <th>Discount</th>
              <th>Type</th>
              <th>Members</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center' }}>No plans found</td>
              </tr>
            ) : (
              plans.map((plan) => (
                <tr key={plan._id}>
                  <td>{plan.name}</td>
                  <td>{plan.duration} month(s)</td>
                  <td>₹{plan.price}</td>
                  <td>{plan.discount}%</td>
                  <td style={{ textTransform: 'capitalize' }}>{plan.membershipType}</td>
                  <td>{plan.currentMembers}/{plan.maxMembers}</td>
                  <td>
                    <span className={`status-badge ${plan.status}`}>
                      {plan.status}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button 
                        className="btn-edit" 
                        onClick={() => openModal(plan)}
                      >
                        Edit
                      </button>
                      <button 
                        className="btn-delete" 
                        onClick={() => handleDelete(plan._id)}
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
              <h2>{editingPlan ? 'Edit Plan' : 'Add New Plan'}</h2>
              <button className="modal-close" onClick={closeModal}>&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Plan Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Duration (months) *</label>
                  <input
                    type="number"
                    name="duration"
                    value={formData.duration}
                    onChange={handleChange}
                    required
                    min="1"
                  />
                </div>

                <div className="form-group">
                  <label>Price *</label>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    required
                    min="0"
                  />
                </div>

                <div className="form-group">
                  <label>Discount (%)</label>
                  <input
                    type="number"
                    name="discount"
                    value={formData.discount}
                    onChange={handleChange}
                    min="0"
                    max="100"
                  />
                </div>

                <div className="form-group">
                  <label>Membership Type</label>
                  <select
                    name="membershipType"
                    value={formData.membershipType}
                    onChange={handleChange}
                  >
                    <option value="basic">Basic</option>
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                    <option value="vip">VIP</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Max Members</label>
                  <input
                    type="number"
                    name="maxMembers"
                    value={formData.maxMembers}
                    onChange={handleChange}
                    min="1"
                  />
                </div>
                {editingPlan && (
                  <div className="form-group">
                    <label>Status</label>
                    <select name="status" value={formData.status} onChange={handleChange}>
                      <option value="active">Active (visible to customers)</option>
                      <option value="inactive">Inactive (hidden)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Description *</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="3"
                  required
                ></textarea>
              </div>

              <div className="form-group">
                <label>Features (one per line)</label>
                <textarea
                  name="features"
                  value={formData.features}
                  onChange={handleChange}
                  rows="5"
                  placeholder="Access to all equipment&#10;Personal trainer sessions&#10;..."
                ></textarea>
              </div>

              <div className="form-group">
                <label>Benefits (one per line)</label>
                <textarea
                  name="benefits"
                  value={formData.benefits}
                  onChange={handleChange}
                  rows="5"
                  placeholder="Free nutrition consultation&#10;Complimentary locker&#10;..."
                ></textarea>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingPlan ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Plans;