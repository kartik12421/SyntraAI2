import cloudinary from "../config/cloudinary.js";

// Builds a signed URL for an authenticated Cloudinary asset.
export const getFileUrl = async ({ publicId, resourceType, format }) => {
  const options = {
    resource_type: resourceType,
    type: "authenticated",
    sign_url: true,
    secure: true,
    analytics: false,
  };

  if (format) {
    options.format = format;
  }

  return cloudinary.url(publicId, options);
};
