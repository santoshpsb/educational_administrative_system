const FeeCategoryConfig = require("../models/FeeCategoryModel");
const { FEE_CATEGORIES } = require("../utils/feeTypesList");
const { getCurrentAcademicYear } = require("../utils/getCurrentAcademicYear");

/**
 * @desc    Get all available fee categories
 * @route   GET /api/fee-categories/all
 * @access  Private (SuperAdmin only)
 */
exports.getAllCategories = (req, res) => {
  res.status(200).json({ categories: FEE_CATEGORIES });
};

/**
 * @desc    Fetch the fee configuration for the current academic year
 * @route   GET /api/fee-categories/config
 * @access  Private (SuperAdmin only)
 */
exports.getFeeConfig = async (req, res) => {
  const year = getCurrentAcademicYear();
  try {
    const config = await FeeCategoryConfig.findOne({ academicYear: year });
    if (!config) {
      return res.status(200).json({
        success: true,
        message: "No config found, returning default.",
        config: { academicYear: year, activeCategories: [] },
      });
    }
    res.status(200).json({ success: true, config });
  } catch (err) {
    console.error("Fetch error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch configuration.",
      error: err.name,
    });
  }
};

/**
 * @desc    Update or create the fee configuration for the current academic year
 * @route   PUT /api/fee-categories/config
 * @access  Private (SuperAdmin only)
 */
exports.updateFeeConfig = async (req, res) => {
  const year = getCurrentAcademicYear();
  const { activeCategories } = req.body;
  
  // Assuming req.tokenadmin is set by your authentication middleware
  const updatedBy = req.user.name;

  // Validate that all categories in the request are valid
  const invalid = activeCategories.filter(cat => !FEE_CATEGORIES.includes(cat));
  if (invalid.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Invalid categories provided: ${invalid.join(", ")}`,
    });
  }

  try {
    const updated = await FeeCategoryConfig.findOneAndUpdate(
      { academicYear: year },
      {
        activeCategories,
        updatedBy,
        updatedAt: new Date(),
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: `Fee categories for ${year} updated successfully.`,
      config: updated
    });
  } catch (err) {
    console.error("Update error:", err);
    res.status(500).json({
      success: false,
      message: "Database error while updating config.",
      error: err.message,
    });
  }
};