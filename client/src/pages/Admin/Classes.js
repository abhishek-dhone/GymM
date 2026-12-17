import React, { useState, useEffect } from "react";
import api from "../../api/api";
import toast from 'react-hot-toast';
import { useConfirm } from '../../components/ConfirmProvider';
import { getErrorMessage } from '../../utils/errors';
import { LoadingState, ErrorState } from '../../components/StateViews';
import "./AdminPages.css";

const Classes = () => {
  const confirm = useConfirm();
  const [classes, setClasses] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    trainer: "",
    day: "Monday",
    startTime: "",
    endTime: "",
    capacity: 20,
    duration: 60,
    difficulty: "beginner",
    price: 0,
    category: "other",
    status: "active",
  });

  useEffect(() => {
    fetchClasses();
    fetchTrainers();
  }, []);

  const fetchClasses = async () => {
    setLoadError('');
    try {
      const { data } = await api.get("/classes");
      setClasses(data);
    } catch (error) {
      setLoadError(getErrorMessage(error, 'Could not load data.'));
      toast.error(getErrorMessage(error, 'Could not load classes.'), { id: 'load-error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchTrainers = async () => {
    try {
      const { data } = await api.get("/trainers");
      setTrainers(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load trainers.'), { id: 'load-error' });
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const dataToSend = {
        ...formData,
        schedule: {
          day: formData.day,
          startTime: formData.startTime,
          endTime: formData.endTime,
        },
      };

      if (editingClass) {
        await api.put(`/classes/${editingClass._id}`, dataToSend);
        toast.success('Class updated successfully');
      } else {
        await api.post("/classes", dataToSend);
        toast.success('Class created successfully');
      }
      fetchClasses();
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save class'));
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete class?',
      message: 'Classes with enrolled members cannot be deleted. Set the status to cancelled instead.',
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/classes/${id}`);
      toast.success('Class deleted successfully');
      fetchClasses();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete class'));
    }
  };

  const openModal = (gymClass = null) => {
    if (gymClass) {
      setEditingClass(gymClass);
      setFormData({
        name: gymClass.name,
        description: gymClass.description,
        trainer: gymClass.trainer?._id || "",
        day: gymClass.schedule?.day || "Monday",
        startTime: gymClass.schedule?.startTime || "",
        endTime: gymClass.schedule?.endTime || "",
        capacity: gymClass.capacity,
        duration: gymClass.duration,
        difficulty: gymClass.difficulty,
        price: gymClass.price,
        category: gymClass.category,
        status: gymClass.status || "active",
      });
    } else {
      setEditingClass(null);
      setFormData({
        name: "",
        description: "",
        trainer: "",
        day: "Monday",
        startTime: "",
        endTime: "",
        capacity: 20,
        duration: 60,
        difficulty: "beginner",
        price: 0,
        category: "other",
        status: "active",
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingClass(null);
  };

  if (loading) {
    return <LoadingState text="Loading classes..." />;
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => {
          setLoading(true);
          fetchClasses();
        }}
      />
    );
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Classes Management</h1>
        <button className="btn-primary" onClick={() => openModal()}>
          + Add New Class
        </button>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Trainer</th>
              <th>Schedule</th>
              <th>Duration</th>
              <th>Capacity</th>
              <th>Price</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {classes.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: "center" }}>
                  No classes found
                </td>
              </tr>
            ) : (
              classes.map((gymClass) => (
                <tr key={gymClass._id}>
                  <td>{gymClass.name}</td>
                  <td>{gymClass.trainer?.name || "N/A"}</td>
                  <td>
                    {gymClass.schedule?.day || "N/A"}{" "}
                    {gymClass.schedule?.startTime || ""}
                  </td>
                  <td>{gymClass.duration} mins</td>
                  <td>
                    {gymClass.enrolledMembers?.length || 0}/{gymClass.capacity}
                  </td>
                  <td>₹{gymClass.price}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-edit"
                        onClick={() => openModal(gymClass)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => handleDelete(gymClass._id)}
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
              <h2>{editingClass ? "Edit Class" : "Add New Class"}</h2>
              <button className="modal-close" onClick={closeModal}>
                &times;
              </button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Class Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Trainer *</label>
                  <select
                    name="trainer"
                    value={formData.trainer}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select Trainer</option>
                    {trainers.map((trainer) => (
                      <option key={trainer._id} value={trainer._id}>
                        {trainer.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Day *</label>
                  <select
                    name="day"
                    value={formData.day}
                    onChange={handleChange}
                    required
                  >
                    <option value="Monday">Monday</option>
                    <option value="Tuesday">Tuesday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Start Time *</label>
                  <input
                    type="time"
                    name="startTime"
                    value={formData.startTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>End Time *</label>
                  <input
                    type="time"
                    name="endTime"
                    value={formData.endTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Duration (minutes) *</label>
                  <input
                    type="number"
                    name="duration"
                    value={formData.duration}
                    onChange={handleChange}
                    required
                    min="15"
                  />
                </div>

                <div className="form-group">
                  <label>Capacity *</label>
                  <input
                    type="number"
                    name="capacity"
                    value={formData.capacity}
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
                  <label>Difficulty</label>
                  <select
                    name="difficulty"
                    value={formData.difficulty}
                    onChange={handleChange}
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Category</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                  >
                    <option value="yoga">Yoga</option>
                    <option value="cardio">Cardio</option>
                    <option value="strength">Strength</option>
                    <option value="crossfit">CrossFit</option>
                    <option value="pilates">Pilates</option>
                    <option value="zumba">Zumba</option>
                    <option value="boxing">Boxing</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                {editingClass && (
                  <div className="form-group">
                    <label>Status</label>
                    <select name="status" value={formData.status} onChange={handleChange}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="cancelled">Cancelled</option>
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
                  rows="4"
                  required
                ></textarea>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingClass ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Classes;
