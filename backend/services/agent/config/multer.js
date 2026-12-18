import multer from "multer";

// Chat attachments are processed in memory and never written to disk, which
// keeps uploads working on free hosts with an ephemeral filesystem (Render, etc).
const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  if (
    file.mimetype === "application/pdf" ||
    file.mimetype.startsWith("image/")
  ) {
    callback(null, true);
  } else {
    callback(new Error("Only PDF and Image are allowed."));
  }
};

export default multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 },
});
