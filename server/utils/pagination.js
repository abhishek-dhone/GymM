// Opt-in pagination: if the request has no ?page or ?limit, we return
// everything (old behaviour, so the current frontend keeps working).
// If it does, we return the page and put totals in response headers,
// so the body is still a plain array.
const paginate = async (req, res, Model, filter, query) => {
  const wantsPaging = req.query.page !== undefined || req.query.limit !== undefined;
  if (!wantsPaging) return query;

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const total = await Model.countDocuments(filter);

  res.set({
    'X-Total-Count': total,
    'X-Total-Pages': Math.ceil(total / limit),
    'X-Page': page,
    'X-Limit': limit
  });

  return query.skip((page - 1) * limit).limit(limit);
};

module.exports = { paginate };
