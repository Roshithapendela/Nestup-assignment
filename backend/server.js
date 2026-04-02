const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

const allowedOrigin = process.env.FRONTEND_URL || true;

// Middleware
app.use(cors({ origin: allowedOrigin }));
app.use(express.json());

// Routes (we will create later)
const userRoutes = require("./routes/userRoutes");
const workItemRoutes = require("./routes/workItemRoutes");
const dependencyRoutes = require("./routes/dependencyRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

app.use("/api/dashboard", dashboardRoutes);
app.use("/api/dependencies", dependencyRoutes);
app.use("/api/users", userRoutes);
app.use("/api/work-items", workItemRoutes);

// MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log(err));

// Server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
