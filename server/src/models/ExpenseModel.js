const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    subcategory: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
    },
    enteredBy: {
      type: String,
      required: true,
      trim:true,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt
  }
);

// Add an index to the 'date' field to optimize date-based queries.
expenseSchema.index({ date: 1 });

module.exports = mongoose.model("Expense", expenseSchema);