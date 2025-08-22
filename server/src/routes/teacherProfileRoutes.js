// /backend/routes/teacherRoutes.js
const express = require("express");
const router = express.Router();
const teacherController = require("../controllers/teacherManagementController"); // Ensure this path is correct
const authenticateUser = require("../middleware/jwtAuthenticationMiddleware"); // Your existing JWT verification middleware
// Assuming checkAdminRole is exported from jwtAuthenticationMiddleware or a separate role middleware file
const checkAdminRole = require("../middleware/adminRoleCheckMiddleware"); // Adjust this path if checkAdminRole is in a different file

// Apply verifyToken middleware to all teacher routes first
router.use(authenticateUser);


router.get("/all", teacherController.getAllTeachers);
router.get("/search",  teacherController.searchTeachers);
router.post("/", checkAdminRole, teacherController.addTeacher);
router.put("/:id", checkAdminRole, teacherController.updateTeacher);
router.delete("/:id", checkAdminRole, teacherController.deleteTeacher);



module.exports = router;
