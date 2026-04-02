const WorkItem = require("../models/WorkItem");
const { cascadeUpdate } = require("../utils/dependencyUtils");
// Create Work Item (Admin)
exports.createWorkItem = async (req, res) => {
  try {
    const { title, description, priority, requiredSkills, assignedTo } =
      req.body;

    const workItem = await WorkItem.create({
      title,
      description,
      priority,
      requiredSkills,
      assignedTo,
      status: "in-progress",
      progress: 0,
    });

    res.status(201).json(workItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get All Work Items (Admin)
exports.getAllWorkItems = async (req, res) => {
  const items = await WorkItem.find().populate(
    "assignedTo",
    "name email skills",
  );

  res.json(items);
};

// Get My Work Items (Member)
exports.getMyWorkItems = async (req, res) => {
  const items = await WorkItem.find({ assignedTo: req.user._id });

  res.json(items);
};

const applyWorkItemUpdate = async (req, res, allowedMode) => {
  try {
    const item = await WorkItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Work item not found" });
    }

    if (
      allowedMode === "self" &&
      item.assignedTo?.toString() !== req.user._id.toString()
    ) {
      return res
        .status(403)
        .json({ message: "You can only update work items assigned to you" });
    }

    const { progress, status, blockedReason } = req.body;

    if (progress !== undefined) item.progress = progress;
    if (status) item.status = status;
    if (blockedReason !== undefined) item.blockedReason = blockedReason;

    // Auto status logic
    if (item.progress === 100) {
      item.status = "done";
    } else if (item.progress > 0 && item.status !== "blocked") {
      item.status = "in-progress";
    }

    await item.save();

    // Trigger dependent-item updates after status/progress changes.
    await cascadeUpdate(item._id);

    res.json(item);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Work Item (Admin can update any work item)
exports.updateWorkItemAdmin = async (req, res) => {
  await applyWorkItemUpdate(req, res, "admin");
};

// Update Work Item (Member can update only assigned work item)
exports.updateWorkItemSelf = async (req, res) => {
  await applyWorkItemUpdate(req, res, "self");
};

// Backward-compatible update endpoint using role-aware check.
exports.updateWorkItem = async (req, res) => {
  try {
    if (req.user?.role === "admin") {
      return applyWorkItemUpdate(req, res, "admin");
    }

    if (req.user?.role === "member") {
      return applyWorkItemUpdate(req, res, "self");
    }

    return res.status(403).json({ message: "Invalid user role" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
