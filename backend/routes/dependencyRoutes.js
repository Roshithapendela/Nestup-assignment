const express = require("express");
const router = express.Router();

const { createDependency } = require("../controllers/dependencyController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// Admin routes
router.post("/", protect, adminOnly, createDependency);

module.exports = router;


