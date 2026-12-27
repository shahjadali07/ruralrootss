const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const env = require("./config/env");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const adminRoutes = require("./routes/adminRoutes");
const farmerRoutes = require("./routes/farmerRoutes");
const farmRoutes = require("./routes/farmRoutes");
const cropRoutes = require("./routes/cropRoutes");
const productRoutes = require("./routes/productRoutes");
const buyerRoutes = require("./routes/buyerRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const farmerOrderRoutes = require("./routes/farmerOrderRoutes");
const availabilityRoutes = require("./routes/availabilityRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const documentRoutes = require("./routes/documentRoutes");
const serviceProviderRoutes = require("./routes/serviceProviderRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const serviceAvailabilityRoutes = require("./routes/serviceAvailabilityRoutes");
const serviceBookingRoutes = require("./routes/serviceBookingRoutes");
const serviceReviewRoutes = require("./routes/serviceReviewRoutes");
const serviceComplaintRoutes = require("./routes/serviceComplaintRoutes");
const adminServiceProviderRoutes = require("./routes/adminServiceProviderRoutes");
const adminServiceRoutes = require("./routes/adminServiceRoutes");
const aiPlannerRoutes = require("./routes/aiPlannerRoutes");
const aiTestRoutes = require("./routes/ai.routes");
const stayRoutes = require("./routes/stayRoutes");
const experienceRoutes = require("./routes/experienceRoutes");
const artisanBusinessRoutes = require("./routes/artisanBusinessRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const marketplaceRoutes = require("./routes/marketplaceRoutes");
const { UPLOADS_DIR } = require("./middleware/uploadMiddleware");
const {
  notFoundHandler,
  errorHandler,
} = require("./middleware/errorMiddleware");

const app = express();

app.set("trust proxy", 1);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
const allowedOrigins = new Set(env.clientOrigins);
if (!env.isProduction) {
  allowedOrigins.add("http://localhost:3000");
  allowedOrigins.add("http://127.0.0.1:3000");
}

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (health checks, server-to-server, curl)
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use("/uploads", express.static(UPLOADS_DIR));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    service: "ruralroots-auth-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/farmers", farmerRoutes);
app.use("/api/farms", farmRoutes);
app.use("/api/crops", cropRoutes);
app.use("/api/products", productRoutes);
app.use("/api/stays", stayRoutes);
app.use("/api/experiences", experienceRoutes);
app.use("/api/artisan-businesses", artisanBusinessRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/marketplace", marketplaceRoutes);
app.use("/api/buyers", buyerRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/farmer/orders", farmerOrderRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/service-providers", serviceProviderRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/service-availability", serviceAvailabilityRoutes);
app.use("/api/service-bookings", serviceBookingRoutes);
app.use("/api/service-reviews", serviceReviewRoutes);
app.use("/api/service-complaints", serviceComplaintRoutes);
app.use("/api/admin/service-providers", adminServiceProviderRoutes);
app.use("/api/admin/services", adminServiceRoutes);
app.use("/api/ai", aiTestRoutes);
app.use("/api/ai", aiPlannerRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

