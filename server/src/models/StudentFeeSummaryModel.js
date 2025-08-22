const mongoose = require("mongoose");
const { FEE_CATEGORIES } = require("../utils/feeTypesList");

// Helper to build hardcoded fee fields
const buildFeeFields = (defaultValue) => {
  return FEE_CATEGORIES.reduce((acc, fee) => {
    acc[fee] = { type: Number, default: defaultValue };
    return acc;
  }, {});
};

const studentFeeSummarySchema = new mongoose.Schema({
studentId: {
    type: mongoose.Schema.Types.ObjectId,  // ✅ changed from String to ObjectId
    required: true,
    ref: "Student" // ✅ used for populate
  },
  academicYear: {
    type: String,
    required: true
  },

  actual: buildFeeFields(null),
  paid: buildFeeFields(0),

  discount: {
    type: Number,
    default: 0
  },

  receiptLinkRef: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "FeeReceiptIndex"
  },

  updatedBy: {
  type: String,
  required: true
},

  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Enforce one record per student per year
studentFeeSummarySchema.index({ studentId: 1, academicYear: 1 }, { unique: true });

module.exports = mongoose.model("StudentFeeSummary", studentFeeSummarySchema);
