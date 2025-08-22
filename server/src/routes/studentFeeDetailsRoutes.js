const express = require("express");
const router = express.Router();
const authenticateUser = require("../middleware/jwtAuthenticationMiddleware");
const checkAdminRole = require("../middleware/adminRoleCheckMiddleware"); // Assuming Admins and Teachers can view this

// Import controller functions as a single object
const studentFeeDetailsController = require("../controllers/studentFeeDetailsController");

// Protect all routes in this file
router.use(authenticateUser);
// Note: You might want to create a more flexible middleware if teachers should access this
// For now, we'll assume Admins and SuperAdmins have access.
router.use(checkAdminRole); 

/**
 * @route   GET /api/student-fee-details/:studentId
 * @desc    Get full fee details for a specific student
 * @access  Private
 */
router.get("/:studentId", studentFeeDetailsController.getStudentFeeDetails);

/**
 * @route   GET /api/student-fee-details/pdf/:receiptId
 * @desc    Download a specific fee receipt as a PDF
 * @access  Private
 */
router.get("/pdf/:receiptId", studentFeeDetailsController.downloadReceiptPdf);

module.exports = router;