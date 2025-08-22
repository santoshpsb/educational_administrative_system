const express = require("express");
const router = express.Router();
const authenticateUser = require("../middleware/jwtAuthenticationMiddleware");

// Import the controller
const dashboardController = require("../controllers/dashboardController");

// Protect all routes in this file
router.use(authenticateUser);

/**
 * @route   GET /api/dashboard/summary
 * @desc    Get summary data for the main dashboard
 * @access  Private (All authenticated roles)
 */
router.get("/summary", dashboardController.getDashboardSummary);

module.exports = router;