const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/jwtAuthenticationMiddleware");
const tuitionFeeReportController = require("../controllers/studentTutionFeeReportController");

// Middleware to protect all routes in this file
router.use(verifyToken);

// GET /api/report/tution/years - Endpoint to get a list of available academic years
router.get("/years", tuitionFeeReportController.getAcademicYears);

// POST /api/report/tution/paginated - Endpoint for the main paginated report data
router.post("/paginated", tuitionFeeReportController.getPaginatedReport);

// POST /api/report/tution/pdf - Endpoint to generate and download the PDF report
router.post("/pdf", tuitionFeeReportController.generatePdf);

module.exports = router;
