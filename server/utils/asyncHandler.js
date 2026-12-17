// Express 4 does not catch errors thrown inside async functions.
// This wrapper forwards any rejected promise to next(err) so the
// central error handler sees it. It replaces try/catch in every route.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
