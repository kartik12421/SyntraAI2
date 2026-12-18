import cloudinary from "../config/cloudinary.js";

const FOLDER = "syntraai";

// Uploads a buffer to Cloudinary as an "authenticated" asset, so it can only be
// fetched through a signed URL. Returns { publicId, resourceType }.
export const uploadFile = async (fileName, buffer, contentType = "") => {
  const isImage = contentType.startsWith("image/");
  const resourceType = isImage ? "image" : "raw";
  const extension = fileName.includes(".")
    ? fileName.split(".").pop()
    : undefined;

  const options = {
    resource_type: resourceType,
    type: "authenticated",
    folder: FOLDER,
  };

  if (isImage) {
    options.public_id = fileName.replace(/\.[^.]+$/, "");
    if (extension) {
      options.format = extension;
    }
  } else {
    // Raw assets (PDF, PPTX, ...) keep their extension in the public id.
    options.public_id = fileName;
  }

  const result = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      options,
      (error, uploaded) => {
        if (error) {
          return reject(error);
        }
        return resolve(uploaded);
      },
    );

    uploadStream.end(buffer);
  });

  return {
    publicId: result.public_id,
    resourceType: result.resource_type,
    format: isImage ? result.format || extension : undefined,
  };
};
