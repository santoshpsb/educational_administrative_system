const express = require("express");
const router = express.Router();
const feeCategoryController = require("../controllers/feeCategoryController");
const authenticateUser = require("../middleware/jwtAuthenticationMiddleware");
const checkSuperAdminRole = require("../middleware/superAdminRoleCheckMiddleware");
const checkAdminRole=require("../middleware/adminRoleCheckMiddleware");

// Middleware to apply to all routes in this file
router.use(authenticateUser);
router.use(checkAdminRole);

// GET /api/fee-categories/all
// Return all allowed fee categories
router.get("/all", feeCategoryController.getAllCategories);

// GET /api/fee-categories/config
// Fetch config for current academic year
router.get("/config", feeCategoryController.getFeeConfig);

// PUT /api/fee-categories/config
// Update or insert config for current academic year
router.put("/config",checkSuperAdminRole, feeCategoryController.updateFeeConfig);

module.exports = router;