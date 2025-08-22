const mongoose = require("mongoose");
const { FEE_CATEGORIES } = require("../utils/feeTypesList");

const feeReceiptSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student",
    required: true
  },
  studentName: {
    type: String,
    required: true
  },
  academicYear: {
    type: String,
    required: true
  },
  payments: [
    {
      category: {
        type: String,
        enum: FEE_CATEGORIES,
        required: true
      },
      amtPaid: {
        type: Number,
        required: true
      }
    }
  ],
  paidBy: {
    type: String,
    required: true // father, mother, guardian, self, etc.
  },
 receivedBy: {
  type: String,
  required: true // Name of the admin
},
  paymentMode: {
    type: String,
    enum: ["cash", "upi", "bank_transfer", "card", "cheque"],
    required: true
  },
  note: {
    type: String
  },
  date: {
    type: Date,
    default: Date.now
  },
  receiptNumber: {
    type: String,
    required: true,
    unique: true
  }
});

module.exports = mongoose.model("FeeReceipt", feeReceiptSchema);