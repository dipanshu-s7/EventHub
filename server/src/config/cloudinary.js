const cloudinary = require("cloudinary").v2;
const env = require("./env");
const { AppError } = require("../middleware/errorHandler");

const isCloudinaryConfigured = () => {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return false;
  }
  if (
    env.CLOUDINARY_CLOUD_NAME.includes("your_cloud_name") ||
    env.CLOUDINARY_API_KEY.includes("your_api_key") ||
    env.CLOUDINARY_API_SECRET.includes("your_api_secret")
  ) {
    return false;
  }
  return true;
};

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const uploadImageBuffer = (buffer, { folder = "eventhub", publicId } = {}) => {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      "Image upload is currently unavailable. Configure CLOUDINARY_* variables in server/.env.",
      503
    );
  }

  return new Promise((resolve, reject) => {
    const uploadOptions = {
      folder,
      resource_type: "image",
      ...(publicId ? { public_id: publicId, overwrite: true } : {}),
    };

    const stream = cloudinary.uploader.upload_stream(uploadOptions, (err, result) => {
      if (err) {
        console.error("[Cloudinary] Upload error:", err.http_code || "", err.message || err);
        return reject(new AppError("Failed to upload image to cloud storage.", 502));
      }
      return resolve({
        url: result.secure_url,
        publicId: result.public_id,
      });
    });

    stream.end(buffer);
  });
};

const deleteImage = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) return null;
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (err) {
    console.error("[Cloudinary] Failed to delete image:", publicId, err.message);
    return null;
  }
};

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadImageBuffer,
  deleteImage,
};
