const express = require("express");
const router = express.Router();
const authenticateUser = require("../middleware/jwtAuthenticationMiddleware");
const checkAdminRole = require("../middleware/adminRoleCheckMiddleware");

// Import the entire controller object under a single name
const feeReportController = require("../controllers/studentOverallFeeReportController");

// Apply authentication and authorization middleware to all routes in this file
router.use(authenticateUser);

/**
 * @route   GET /api/fee-reports/years
 * @desc    Get all unique academic years for the report dropdown
 * @access  Private (Admin, SuperAdmin)
 */
router.get("/years", feeReportController.getAcademicYears);

/**
 * @route   GET /api/fee-reports/
 * @desc    Get the main fee report with pagination and search
 * @access  Private (Admin, SuperAdmin)
 */
router.get("/", feeReportController.getFeeReport);

/**
 * @route   POST /api/fee-reports/pdf
 * @desc    Download the fee report as a PDF
 * @access  Private (Admin, SuperAdmin)
 */
router.post("/pdf", feeReportController.downloadFeeReportPdf);

module.exports = router;