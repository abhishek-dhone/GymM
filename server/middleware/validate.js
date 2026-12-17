const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Put this AFTER a list of express-validator checks.
// If any check failed, stop here with a 400 and a readable list of problems.
module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  const error = new AppError(errors.map((e) => e.message).join('. '), 400, 'VALIDATION_ERROR');
  error.errors = errors;
  next(error);
};
