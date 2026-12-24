const cloudinary = require("cloudinary").v2;
const env = require("../config/env");

async function verifyCloudinary() {
  if (
    !env.cloudinaryCloudName ||
    !env.cloudinaryApiKey ||
    !env.cloudinaryApiSecret
  ) {
    console.error("FAILURE:");
    console.error("Cloudinary configuration verification failed.");
    console.error(
      "Check environment variables and Cloudinary credentials."
    );
    process.exit(1);
  }

  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });

  try {
    await cloudinary.api.usage();
    console.log("SUCCESS:");
    console.log("Cloudinary credentials verified successfully.");
    process.exit(0);
  } catch {
    console.error("FAILURE:");
    console.error("Cloudinary configuration verification failed.");
    console.error(
      "Check environment variables and Cloudinary credentials."
    );
    process.exit(1);
  }
}

verifyCloudinary();
