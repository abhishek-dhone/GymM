import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api/api';
import { useConfirm } from '../../components/ConfirmProvider';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/formatDate';
import './AdminPages.css';

const PAGE_SIZE = 10;

// Inbox for messages sent through the public "Contact us" form.
const Messages = () => {
  const confirm = useConfirm();
  const [messages, setMessages] = useState([]);
  const [filter, setFilter] = useState(''); // '', 'unread', 'read'
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const totalPages = Math.max(Math.ceil(totalCount / PAGE_SIZE), 1);

  const fetchMessages = useCallback(async () => {
    setError('');
    try {
      const { data, headers } = await api.get('/contact', {
        params: { status: filter || undefined, page, limit: PAGE_SIZE }
      });
      setMessages(data);
      setTotalCount(Number(headers['x-total-count'] || data.length));
      if (data.length === 0 && page > 1) setPage(page - 1);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load messages.'));
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const changeFilter = (value) => {
    setFilter(value);
    setPage(1);
  };

  const openMessage = async (message) => {
    setSelected(message);
    if (!message.isRead) {
      try {
        await api.put(`/contact/${message._id}/read`, {});
        setMessages((prev) => prev.map((m) => (m._id === message._id ? { ...m, isRead: true } : m)));
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not mark the message as read.'));
      }
    }
  };

  const handleDelete = async (message) => {
    const ok = await confirm({
      title: 'Delete this message?',
      message: `Message from ${message.name} will be removed permanently.`,
      confirmText: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/contact/${message._id}`);
      toast.success('Message deleted');
      setSelected(null);
      fetchMessages();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete message'));
    }
  };

  if (loading) return <LoadingState text="Loading messages..." />;
  if (error && messages.length === 0) return <ErrorState message={error} onRetry={fetchMessages} />;

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Messages</h1>
      </div>

      <div className="list-toolbar">
        <select value={filter} onChange={(e) => changeFilter(e.target.value)} aria-label="Filter messages">
          <option value="">All messages</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      {messages.length === 0 ? (
        <EmptyState icon="✉️" text="No messages yet." />
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>From</th>
                <th>Subject</th>
                <th>Received</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((message) => (
                <tr key={message._id} style={{ fontWeight: message.isRead ? 400 : 700 }}>
                  <td>
                    {message.name}
                    <div style={{ fontWeight: 400, fontSize: '0.85rem', color: '#7f8c8d' }}>{message.email}</div>
                  </td>
                  <td>{message.subject}</td>
                  <td>{formatDateTime(message.createdAt)}</td>
                  <td>
                    <span className={`status-badge ${message.isRead ? 'read' : 'unread'}`}>
                      {message.isRead ? 'read' : 'unread'}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-edit" onClick={() => openMessage(message)}>
                        Open
                      </button>
                      <button className="btn-delete" onClick={() => handleDelete(message)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <button onClick={() => setPage(page - 1)} disabled={page <= 1}>
            ← Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Next →
          </button>
        </div>
      )}

      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="modal-content small-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selected.subject}</h2>
              <button className="modal-close" onClick={() => setSelected(null)} aria-label="Close">
                &times;
              </button>
            </div>
            <dl className="detail-list">
              <dt>From</dt>
              <dd>{selected.name}</dd>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${selected.email}`}>{selected.email}</a>
              </dd>
              <dt>Phone</dt>
              <dd>{selected.phone || 'N/A'}</dd>
              <dt>Received</dt>
              <dd>{formatDateTime(selected.createdAt)}</dd>
            </dl>
            {/* React escapes this text automatically, so a malicious message cannot inject HTML */}
            <div className="message-body">{selected.message}</div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;
