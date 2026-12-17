import React, { useState, useEffect, useRef } from "react";
import api from "../../api/api";
import toast from 'react-hot-toast';
import { useConfirm } from '../../components/ConfirmProvider';
import { getErrorMessage } from '../../utils/errors';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { formatDate } from "../../utils/formatDate";
import useDebounce from "../../hooks/useDebounce";
import "./AdminPages.css";

const PAGE_SIZE = 10;

const Members = () => {
  const confirm = useConfirm();
  const [members, setMembers] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true); // first load only
  const [fetching, setFetching] = useState(false); // later reloads (search/page)
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [detailsMember, setDetailsMember] = useState(null);
  const requestId = useRef(0); // lets us ignore out-of-date responses
  const debouncedSearch = useDebounce(search, 400); // wait until the user stops typing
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

  const totalPages = Math.max(Math.ceil(totalCount / PAGE_SIZE), 1);

  // dropdown data: loaded once
  useEffect(() => {
    fetchTrainers();
    fetchClasses();
    fetchPlans();
  }, []);

  // a new search or filter always starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  // the member list: reloaded whenever search / filter / page change
  useEffect(() => {
    fetchMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, statusFilter, page]);

  const fetchMembers = async () => {
    const thisRequest = ++requestId.current;
    setFetching(true);
    setLoadError("");
    try {
      const { data, headers } = await api.get("/users", {
        params: {
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          page,
          limit: PAGE_SIZE,
        },
      });
      if (thisRequest !== requestId.current) return; // a newer request is in flight
      setMembers(data);
      setTotalCount(Number(headers["x-total-count"] || data.length));
      // we deleted the last row of the last page: step back one page
      if (data.length === 0 && page > 1) setPage(page - 1);
    } catch (error) {
      if (thisRequest !== requestId.current) return;
      setLoadError(getErrorMessage(error, "Could not load members."));
    } finally {
      if (thisRequest === requestId.current) {
        setLoading(false);
        setFetching(false);
      }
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

  const fetchClasses = async () => {
    try {
      const { data } = await api.get("/classes");
      setClasses(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load classes.'), { id: 'load-error' });
    }
  };

  const fetchPlans = async () => {
    try {
      const { data } = await api.get("/plans");
      setPlans(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load plans.'), { id: 'load-error' });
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
        toast.success('Member updated successfully');
      } else {
        await api.post("/users", formData);
        toast.success('Member created successfully');
      }
      fetchMembers();
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save member'));
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    try {
      if (assignType === "trainer") {
        await api.post(`/users/${selectedMember._id}/assign-trainer`, {
          trainerId: assignData.trainerId,
        });
        toast.success('Trainer assigned successfully');
      } else if (assignType === "class") {
        await api.post(`/users/${selectedMember._id}/assign-class`, {
          classId: assignData.classId,
        });
        toast.success('Class assigned successfully');
      } else if (assignType === "plan") {
        await api.post(`/users/${selectedMember._id}/assign-plan`, {
          planId: assignData.planId,
          duration: parseInt(assignData.duration),
        });
        toast.success('Plan assigned successfully');
      }
      fetchMembers();
      closeAssignModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to assign'));
    }
  };

  const handleCancelPlan = async (member) => {
    const ok = await confirm({
      title: "Cancel this member's plan?",
      message: `${member.name} will lose their active plan and the slot is released.`,
      confirmText: "Cancel plan",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.post(`/users/${member._id}/cancel-plan`);
      toast.success("Plan cancelled");
      fetchMembers();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to cancel plan"));
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete member?',
      message: 'This also removes their enrolments, trainer link and attendance records. It cannot be undone.',
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success('Member deleted successfully');
      fetchMembers();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete member'));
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

  

  if (loading) {
    return <LoadingState text="Loading members..." />;
  }

  if (loadError && members.length === 0 && !debouncedSearch && !statusFilter) {
    return <ErrorState message={loadError} onRetry={fetchMembers} />;
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Members Management</h1>
        <button className="btn-primary" onClick={() => openModal()}>
          + Add New Member
        </button>
      </div>

      <div className="list-toolbar">
        <input
          type="search"
          placeholder="Search by name, email or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search members"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {loadError && <div className="error-message" role="alert">{loadError}</div>}

      <div className="table-container" style={{ opacity: fetching ? 0.6 : 1 }}>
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
                        className="btn-assign"
                        onClick={() => setDetailsMember(member)}
                        title="View details"
                      >
                        📄
                      </button>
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
                      {member.assignedPlan && (
                        <button
                          className="btn-assign"
                          onClick={() => handleCancelPlan(member)}
                          title="Cancel active plan"
                        >
                          ⛔
                        </button>
                      )}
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

      {totalPages > 1 && (
        <div className="pagination">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1 || fetching}>
            ← Previous
          </button>
          <span>
            Page {page} of {totalPages} ({totalCount} members)
          </span>
          <button onClick={() => setPage(page + 1)} disabled={page >= totalPages || fetching}>
            Next →
          </button>
        </div>
      )}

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
                    {classes.filter((c) => c.status === "active").map((cls) => (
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
      {detailsMember && (
        <div className="modal-overlay" onClick={() => setDetailsMember(null)}>
          <div className="modal-content small-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Member details</h2>
              <button className="modal-close" onClick={() => setDetailsMember(null)} aria-label="Close">
                &times;
              </button>
            </div>
            <dl className="detail-list">
              <dt>Name</dt>
              <dd>{detailsMember.name}</dd>
              <dt>Email</dt>
              <dd>{detailsMember.email}</dd>
              <dt>Phone</dt>
              <dd>{detailsMember.phone || "N/A"}</dd>
              <dt>Status</dt>
              <dd>
                <span className={`status-badge ${detailsMember.membershipStatus}`}>
                  {detailsMember.membershipStatus}
                </span>
              </dd>
              <dt>Joined</dt>
              <dd>{formatDate(detailsMember.joinDate)}</dd>
              <dt>Current plan</dt>
              <dd>
                {detailsMember.assignedPlan
                  ? `${detailsMember.assignedPlan.name} (until ${formatDate(
                      (detailsMember.purchasedPlans || []).find((p) => p.status === "active")?.expiryDate
                    )})`
                  : "None"}
              </dd>
              <dt>Trainer</dt>
              <dd>{detailsMember.assignedTrainer?.name || "None"}</dd>
              <dt>Classes</dt>
              <dd>{detailsMember.assignedClasses?.length || 0}</dd>
            </dl>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setDetailsMember(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Members;
