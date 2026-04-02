const express = require("express");
const router = express.Router();

const {
  createWorkItem,
  getAllWorkItems,
  getMyWorkItems,
  updateWorkItem,
  updateWorkItemAdmin,
  updateWorkItemSelf,
} = require("../controllers/workItemController");

const {
  protect,
  adminOnly,
  memberOnly,
} = require("../middleware/authMiddleware");

// Admin routes
router.post("/", protect, adminOnly, createWorkItem);
router.get("/", protect, adminOnly, getAllWorkItems);

// Member routes
router.get("/my", protect, getMyWorkItems);
router.put("/:id/admin", protect, adminOnly, updateWorkItemAdmin);
router.put("/:id/self", protect, memberOnly, updateWorkItemSelf);
router.put("/:id", protect, updateWorkItem);

module.exports = router;
