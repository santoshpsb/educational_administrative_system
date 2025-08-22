// src/routes/studentRoutes.js
const express = require("express");
const router = express.Router();
const studentController = require("../controllers/studentManagementController");

// Assuming your JWT authentication middleware is located here:
const verifyToken = require("../middleware/jwtAuthenticationMiddleware");

// Your specific admin role check middleware
const checkAdminRole = require("../middleware/adminRoleCheckMiddleware"); // Ensure this path is correct

// Apply general authentication middleware to ALL routes in this router.
// This ensures that only authenticated users can access any student-related route.
router.use(verifyToken);

// --- Routes Requiring Admin/SuperAdmin Role ---

// API to add a new student - Requires 'admin' or 'superadmin' role
router.post("/", checkAdminRole, studentController.addStudent);

// API to deactivate a student - Requires 'admin' or 'superadmin' role
router.put("/deactivate/:id", checkAdminRole, studentController.deactivateStudent);

// API to update a student's data - Requires 'admin' or 'superadmin' role
router.put("/:id", checkAdminRole, studentController.updateStudent);

// --- Routes Accessible by Any Authenticated User ---

// API to get all students with pagination - Accessible by any authenticated user
router.get("/all", studentController.getAllStudents);

// API to search students by ID or Name - Accessible by any authenticated user
router.get("/search", studentController.searchStudents);


router.get("/check-admission-class-availability",checkAdminRole, studentController.checkAdmissionClassAvailability);


module.exports = router;