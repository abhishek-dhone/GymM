import React, { useState, useEffect } from "react";
import api from "../../api/api";
import { formatDate } from "../../utils/formatDate";
import "./AdminPages.css";

const Members = () => {
  const [members, setMembers] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignType, setAssignType] = useState(""); // 'trainer', 'class', 'plan'
  const [selectedMember, setSelectedMember] = useState(null);
  const [editingMember, setEditingMember] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    address: "",
    dateOfBirth: "",
    gender: "",
    membershipStatus: "inactive",
  });
  const [assignData, setAssignData] = useState({
    trainerId: "",
    classId: "",
    planId: "",
    duration: 1,
  });

  useEffect(() => {
    fetchMembers();
    fetchTrainers();
    fetchClasses();
    fetchPlans();
  }, []);

  const fetchMembers = async () => {
    try {
      const { data } = await api.get("/users");
      setMembers(data);
    } catch (error) {
      console.error("Error fetching members:", error);
      alert("Failed to fetch members");
    } finally {
      setLoading(false);
    }
  };

  const fetchTrainers = async () => {
    try {
      const { data } = await api.get("/trainers");
      setTrainers(data);
    } catch (error) {
      console.error("Error fetching trainers:", error);
    }
  };

  const fetchClasses = async () => {
    try {
      const { data } = await api.get("/classes");
      setClasses(data);
    } catch (error) {
      console.error("Error fetching classes:", error);
    }
  };

  const fetchPlans = async () => {
    try {
      const { data } = await api.get("/plans");
      setPlans(data);
    } catch (error) {
      console.error("Error fetching plans:", error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleAssignChange = (e) => {
    setAssignData({
      ...assignData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingMember) {
        await api.put(`/users/${editingMember._id}`, formData);
        alert("Member updated successfully");
      } else {
        await api.post("/users", formData);
        alert("Member created successfully");
      }
      fetchMembers();
      closeModal();
    } catch (error) {
      console.error("Error saving member:", error);
      alert(error.response?.data?.message || "Failed to save member");
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    try {
      if (assignType === "trainer") {
        await api.post(`/users/${selectedMember._id}/assign-trainer`, {
          trainerId: assignData.trainerId,
        });
        alert("Trainer assigned successfully");
      } else if (assignType === "class") {
        await api.post(`/users/${selectedMember._id}/assign-class`, {
          classId: assignData.classId,
        });
        alert("Class assigned successfully");
      } else if (assignType === "plan") {
        await api.post(`/users/${selectedMember._id}/assign-plan`, {
          planId: assignData.planId,
          duration: parseInt(assignData.duration),
        });
        alert("Plan assigned successfully");
      }
      fetchMembers();
      closeAssignModal();
    } catch (error) {
      console.error("Error assigning:", error);
      alert(error.response?.data?.message || "Failed to assign");
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this member?")) {
      try {
        await api.delete(`/users/${id}`);
        alert("Member deleted successfully");
        fetchMembers();
      } catch (error) {
        console.error("Error deleting member:", error);
        alert("Failed to delete member");
      }
    }
  };

  const openModal = (member = null) => {
    if (member) {
      setEditingMember(member);
      setFormData({
        name: member.name,
        email: member.email,
        password: "",
        phone: member.phone || "",
        address: member.address || "",
        dateOfBirth: member.dateOfBirth ? member.dateOfBirth.split("T")[0] : "",
        gender: member.gender || "",
        membershipStatus: member.membershipStatus,
      });
    } else {
      setEditingMember(null);
      setFormData({
        name: "",
        email: "",
        password: "",
        phone: "",
        address: "",
        dateOfBirth: "",
        gender: "",
        membershipStatus: "inactive",
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingMember(null);
  };

  const openAssignModal = (member, type) => {
    setSelectedMember(member);
    setAssignType(type);
    setAssignData({
      trainerId: "",
      classId: "",
      planId: "",
      duration: 1,
    });
    setShowAssignModal(true);
  };

  const closeAssignModal = () => {
    setShowAssignModal(false);
    setSelectedMember(null);
    setAssignType("");
  };

  const viewMemberDetails = (member) => {
    alert(`
Member Details:
Name: ${member.name}
Email: ${member.email}
Phone: ${member.phone || "N/A"}
Status: ${member.membershipStatus}
Assigned Trainer: ${member.assignedTrainer?.name || "None"}
Assigned Classes: ${member.assignedClasses?.length || 0}
Purchased Plans: ${member.purchasedPlans?.length || 0}
    `);
  };

  if (loading) {
    return <div className="loading-container">Loading members...</div>;
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Members Management</h1>
        <button className="btn-primary" onClick={() => openModal()}>
          + Add New Member
        </button>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Status</th>
              <th>Join Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: "center" }}>
                  No members found
                </td>
              </tr>
            ) : (
              members.map((member) => (
                <tr key={member._id}>
                  <td>{member.name}</td>
                  <td>{member.email}</td>
                  <td>{member.phone || "N/A"}</td>
                  <td>
                    <span className={`status-badge ${member.membershipStatus}`}>
                      {member.membershipStatus}
                    </span>
                  </td>
                  <td>{formatDate(member.joinDate)}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-edit"
                        onClick={() => openModal(member)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn-assign"
                        onClick={() => openAssignModal(member, "trainer")}
                        title="Assign Trainer"
                      >
                        👨‍🏫
                      </button>
                      <button
                        className="btn-assign"
                        onClick={() => openAssignModal(member, "class")}
                        title="Assign Class"
                      >
                        📚
                      </button>
                      <button
                        className="btn-assign"
                        onClick={() => openAssignModal(member, "plan")}
                        title="Assign Plan"
                      >
                        💳
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => handleDelete(member._id)}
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

      {/* Edit/Create Member Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingMember ? "Edit Member" : "Add New Member"}</h2>
              <button className="modal-close" onClick={closeModal}>
                &times;
              </button>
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
                  <label>Password {!editingMember && "*"}</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required={!editingMember}
                    placeholder={
                      editingMember ? "Leave blank to keep current" : ""
                    }
                  />
                </div>

                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label>Date of Birth</label>
                  <input
                    type="date"
                    name="dateOfBirth"
                    value={formData.dateOfBirth}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label>Gender</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                  >
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Membership Status</label>
                  <select
                    name="membershipStatus"
                    value={formData.membershipStatus}
                    onChange={handleChange}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Address</label>
                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  rows="3"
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
                  {editingMember ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {showAssignModal && (
        <div className="modal-overlay" onClick={closeAssignModal}>
          <div
            className="modal-content small-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>
                Assign{" "}
                {assignType === "trainer"
                  ? "Trainer"
                  : assignType === "class"
                  ? "Class"
                  : "Plan"}{" "}
                to {selectedMember?.name}
              </h2>
              <button className="modal-close" onClick={closeAssignModal}>
                &times;
              </button>
            </div>
            <form onSubmit={handleAssignSubmit} className="modal-form">
              {assignType === "trainer" && (
                <div className="form-group">
                  <label>Select Trainer *</label>
                  <select
                    name="trainerId"
                    value={assignData.trainerId}
                    onChange={handleAssignChange}
                    required
                  >
                    <option value="">Choose a trainer...</option>
                    {trainers.map((trainer) => (
                      <option key={trainer._id} value={trainer._id}>
                        {trainer.name} - {trainer.specialization}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {assignType === "class" && (
                <div className="form-group">
                  <label>Select Class *</label>
                  <select
                    name="classId"
                    value={assignData.classId}
                    onChange={handleAssignChange}
                    required
                  >
                    <option value="">Choose a class...</option>
                    {classes.map((cls) => (
                      <option key={cls._id} value={cls._id}>
                        {cls.name} - {cls.schedule?.day}{" "}
                        {cls.schedule?.startTime}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {assignType === "plan" && (
                <>
                  <div className="form-group">
                    <label>Select Plan *</label>
                    <select
                      name="planId"
                      value={assignData.planId}
                      onChange={handleAssignChange}
                      required
                    >
                      <option value="">Choose a plan...</option>
                      {plans.map((plan) => (
                        <option key={plan._id} value={plan._id}>
                          {plan.name} - ₹{plan.price} ({plan.duration} months)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Duration (months) *</label>
                    <input
                      type="number"
                      name="duration"
                      value={assignData.duration}
                      onChange={handleAssignChange}
                      min="1"
                      required
                    />
                    <small style={{ color: "#7f8c8d", fontSize: "0.85rem" }}>
                      This will be added to purchasedPlans with expiry date
                    </small>
                  </div>
                </>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeAssignModal}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Assign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Members;
