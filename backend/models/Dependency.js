// models/Dependency.js

const mongoose = require("mongoose");

const dependencySchema = new mongoose.Schema({
  predecessor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "WorkItem",
    required: true,
  },

  successor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "WorkItem",
    required: true,
  },

  type: {
    type: String,
    enum: ["partial", "full"],
    required: true,
  },

  threshold: {
    type: Number,
    default: 100, // for full dependency
    min: 0,
    max: 100,
  }

}, { timestamps: true });

module.exports = mongoose.model("Dependency", dependencySchema);