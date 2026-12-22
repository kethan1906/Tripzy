/** Small helpers that keep controllers free of try/catch and validation boilerplate. */

const { validationResult } = require('express-validator');

class HttpError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

/** Forward rejected promises from async handlers to the error middleware. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Run express-validator chains, then reject with a 400 that names the first problem. */
const validate = (chains) => [
  ...chains,
  (req, res, next) => {
    const errors = validationResult(req).array();
    if (errors.length === 0) return next();
    return next(new HttpError(400, errors[0].msg, errors.map((e) => ({ field: e.path, message: e.msg }))));
  }
];

/** Copy only the listed keys, so clients cannot set fields such as `user`. */
const pick = (source, keys) => Object.fromEntries(
  keys.filter((k) => source[k] !== undefined).map((k) => [k, source[k]])
);

const paging = (query, defaultLimit) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

module.exports = { HttpError, asyncHandler, validate, pick, paging };
