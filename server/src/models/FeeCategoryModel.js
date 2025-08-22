const mongoose = require("mongoose");
const { FEE_CATEGORIES } = require("../utils/feeTypesList");

const feeCategoryConfigSchema = new mongoose.Schema({
  academicYear: {
    type: String,
    required: true,
    unique: true,
  },
  activeCategories: {
    type: [String],
    required: true,
    default: [],
    enum: FEE_CATEGORIES,
  },
  updatedBy: {
    type: String, // stores admin name
    required: true,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("FeeCategoryConfig", feeCategoryConfigSchema);
