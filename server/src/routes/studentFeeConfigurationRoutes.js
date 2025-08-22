const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/jwtAuthenticationMiddleware");
const checkAdminRole=require("../middleware/adminRoleCheckMiddleware");

const studentFeeConfigController = require("../controllers/studentFeeConfigController");

router.use(verifyToken);
router.use(checkAdminRole);

// Route to get student fee configuration details
router.get("/init", studentFeeConfigController.getStudentConfig);

// Route to save or update student fee summary
router.post("/summary", studentFeeConfigController.saveStudentConfig);

module.exports = router;
