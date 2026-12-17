const pad = (n) => String(n).padStart(2, '0');

export const formatDate = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export const formatDateTime = (date) => {
  if (!date) return '';
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// For <input type="date">. Uses the browser's LOCAL date.
// (The old version used toISOString(), which is UTC: after midnight in India it
// returned YESTERDAY's date, so "today's attendance" showed the wrong day.)
export const formatDateInput = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// For a 'YYYY-MM-DD' string coming from the API (attendance dateKey).
// Built from the parts, so no timezone shifting can change the day.
export const formatDateKey = (dateKey) => {
  if (!dateKey) return '';
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export const formatTime = (time) => (time ? time : '');

export const formatCurrency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
