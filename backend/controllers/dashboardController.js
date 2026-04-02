// controllers/dashboardController.js

const WorkItem = require("../models/WorkItem");
const Dependency = require("../models/Dependency");

// 🟢 ADMIN DASHBOARD
exports.getAdminDashboard = async (req, res) => {
  try {
    const workItems = await WorkItem.find().populate("assignedTo", "name");

    // Workload per user
    const workload = {};
    workItems.forEach(item => {
      const user = item.assignedTo?.name || "Unassigned";
      workload[user] = (workload[user] || 0) + 1;
    });

    // Bottlenecks (blocked tasks)
    const bottlenecks = workItems.filter(item => item.status === "blocked");

    // Dependency graph (edges)
    const dependencies = await Dependency.find();

    const graph = dependencies.map(dep => ({
      from: dep.predecessor,
      to: dep.successor,
      type: dep.type,
      threshold: dep.threshold,
    }));

    res.json({
      totalTasks: workItems.length,
      workload,
      bottlenecks,
      graph,
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 🔵 MEMBER DASHBOARD
exports.getMemberDashboard = async (req, res) => {
  try {
    const myTasks = await WorkItem.find({ assignedTo: req.user._id });

    // Tasks I am blocking others
    const myTaskIds = myTasks.map(t => t._id);

    const blocking = await Dependency.find({
      predecessor: { $in: myTaskIds }
    });

    const blockingTaskIds = blocking.map(b => b.successor);

    const blockingTasks = await WorkItem.find({
      _id: { $in: blockingTaskIds }
    });

    res.json({
      myTasks,
      blockingTasks,
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};