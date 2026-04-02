// controllers/dependencyController.js

const Dependency = require("../models/Dependency");
const {
  hasCycle,
  checkAndUpdateStatus,
  cascadeUpdate,
} = require("../utils/dependencyUtils");

// Create dependency
exports.createDependency = async (req, res) => {
  try {
    const { predecessor, successor, type, threshold } = req.body;

    if (predecessor === successor) {
      return res.status(400).json({ message: "Self dependency not allowed" });
    }

    // 🔴 Cycle check
    const cycle = await hasCycle(successor, predecessor);
    if (cycle) {
      return res.status(400).json({ message: "Circular dependency detected" });
    }

    const dep = await Dependency.create({
      predecessor,
      successor,
      type,
      threshold: type === "full" ? 100 : threshold,
    });

    // check status after adding dependency
    await checkAndUpdateStatus(successor);
    await cascadeUpdate(successor);

    res.status(201).json(dep);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
