const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authenticateUser = require('../middleware/jwtAuthenticationMiddleware');
const checkSuperAdminRole = require('../middleware/superAdminRoleCheckMiddleware'); 


router.post("/login", authController.loginUser);
router.post("/logout", authController.logoutUser);
router.get("/check-auth", authController.checkAuth);
router.post('/register', authenticateUser, checkSuperAdminRole, authController.registerUser);

module.exports = router;