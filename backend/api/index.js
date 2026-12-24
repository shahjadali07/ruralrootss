const { connectDB } = require("../src/config/db");
const app = require("../src/app");

module.exports = async function handler(req, res) {
  try {
    await connectDB();
    return app(req, res);
  } catch (err) {
    console.error("[Vercel Serverless] Database connection error:", err.message);
    return res.status(503).json({
      success: false,
      message: "Service temporarily unavailable. Unable to connect to database.",
    });
  }
};
