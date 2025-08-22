// routes/teacherSalaryRoutes.js
const express = require("express");
const router = express.Router();
const teacherSalaryController = require("../controllers/teacherSalaryController");
const verifyToken = require("../middleware/jwtAuthenticationMiddleware");
const admincheck=require("../middleware/adminRoleCheckMiddleware")

// Apply authentication middleware to all routes in this router
router.use(verifyToken);
router.use(admincheck);

// POST /api/teacherSalary - Add a new salary record
router.post("/", teacherSalaryController.addTeacherSalary);

// GET /api/teacherSalary/check/:teacherId - Check if teacher exists and salary already added for a month
router.get("/check/:teacherId", teacherSalaryController.checkTeacherAndSalary);

// GET /api/teacherSalary/view/:year/:month - Get paginated salary records for a month/year
router.get("/view/:year/:month", teacherSalaryController.viewTeacherSalaries);

// GET /api/teacherSalary/export-pdf/:year/:month - Generate and export PDF report
router.get("/export-pdf/:year/:month", teacherSalaryController.exportSalaryPdf);

module.exports = router;