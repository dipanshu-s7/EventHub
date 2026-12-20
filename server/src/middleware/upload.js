const multer = require("multer");
const { AppError } = require("./errorHandler");

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new AppError("Unsupported file format. Please upload a JPEG, PNG, WEBP, or GIF image.", 400)
    );
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

const uploadSingleImage = (fieldName) => (req, res, next) => {
  const middleware = upload.single(fieldName);
  middleware(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError("Image size must not exceed 5 MB.", 400));
      }
      return next(new AppError(err.message || "File upload error.", 400));
    }

    return next(err);
  });
};

module.exports = {
  upload,
  uploadSingleImage,
  MAX_FILE_SIZE_BYTES,
};
