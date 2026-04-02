// routes/dashboardRoutes.js

const express = require("express");
const router = express.Router();

const {
  getAdminDashboard,
  getMemberDashboard
} = require("../controllers/dashboardController");

const { protect, adminOnly } = require("../middleware/authMiddleware");

// Admin
router.get("/admin", protect, adminOnly, getAdminDashboard);

// Member
router.get("/member", protect, getMemberDashboard);

module.exports = router;