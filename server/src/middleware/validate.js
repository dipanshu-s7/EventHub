const { AppError } = require("./errorHandler");

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * Replaces validated properties with parsed/sanitized values.
 */
const validate = (schemas = {}) => (req, res, next) => {
  const validationErrors = [];

  for (const key of ["params", "query", "body"]) {
    const schema = schemas[key];
    if (!schema) continue;

    const result = schema.safeParse(req[key]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        validationErrors.push({
          field: issue.path.join(".") || key,
          message: issue.message,
        });
      }
    } else {
      req[key] = result.data;
    }
  }

  if (validationErrors.length > 0) {
    return next(new AppError("Validation failed", 400, validationErrors));
  }

  return next();
};

module.exports = validate;
