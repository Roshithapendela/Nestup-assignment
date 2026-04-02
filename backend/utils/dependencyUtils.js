// utils/dependencyUtils.js

const Dependency = require("../models/Dependency");
const WorkItem = require("../models/WorkItem");

const AUTO_BLOCKED_PREFIX = "Dependency gate:";

// 🔴 Detect circular dependency using DFS
const hasCycle = async (startId, targetId) => {
  const visited = new Set();

  const dfs = async (current) => {
    if (current.toString() === targetId.toString()) return true;

    if (visited.has(current.toString())) return false;

    visited.add(current.toString());

    const dependencies = await Dependency.find({ predecessor: current });

    for (let dep of dependencies) {
      if (await dfs(dep.successor)) return true;
    }

    return false;
  };

  return dfs(startId);
};

// 🟢 Check if task should be unblocked
const checkAndUpdateStatus = async (taskId) => {
  const deps = await Dependency.find({ successor: taskId });

  if (!deps.length) {
    return;
  }

  let canStart = true;
  let blockedReason = "";

  for (let dep of deps) {
    const predecessor = await WorkItem.findById(dep.predecessor);

    if (!predecessor) {
      canStart = false;
      blockedReason = `${AUTO_BLOCKED_PREFIX} Missing predecessor work item.`;
      break;
    }

    if (dep.type === "full" && predecessor.progress < 100) {
      canStart = false;
      blockedReason = `${AUTO_BLOCKED_PREFIX} Waiting for \"${predecessor.title}\" to reach 100%.`;
      break;
    }

    if (dep.type === "partial" && predecessor.progress < dep.threshold) {
      canStart = false;
      blockedReason = `${AUTO_BLOCKED_PREFIX} Waiting for \"${predecessor.title}\" to reach ${dep.threshold}%.`;
      break;
    }
  }

  const task = await WorkItem.findById(taskId);

  if (!task || task.status === "done") {
    return;
  }

  const hasAutoReason = task.blockedReason?.startsWith(AUTO_BLOCKED_PREFIX);

  if (!canStart) {
    task.status = "blocked";
    task.blockedReason = blockedReason;
    await task.save();
    return;
  }

  if (task.status === "blocked" && (hasAutoReason || !task.blockedReason)) {
    task.status = "in-progress";
    task.blockedReason = "";
    await task.save();
  }
};

// 🔁 Cascade update
const cascadeUpdate = async (taskId) => {
  const dependents = await Dependency.find({ predecessor: taskId });

  for (let dep of dependents) {
    await checkAndUpdateStatus(dep.successor);
    await cascadeUpdate(dep.successor);
  }
};

module.exports = {
  hasCycle,
  checkAndUpdateStatus,
  cascadeUpdate,
};
