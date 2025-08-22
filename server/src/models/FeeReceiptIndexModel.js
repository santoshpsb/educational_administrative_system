const mongoose = require("mongoose");

const feeReceiptIndexSchema = new mongoose.Schema({
    // A reference to the student's profile.
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    // The academic year for which this receipt index is valid.
    academicYear: {
        type: String,
        required: true
    },
    // An array containing ObjectIds of all fee receipts for this student in the academic year.
    receipts: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "FeeReceipt"
        }
    ]
}, {
    // Mongoose's built-in timestamps will automatically add a 'createdAt' and 'updatedAt' field.
    // 'createdAt' indicates when the index document was first created,
    // and 'updatedAt' shows when the last receipt was added.
    timestamps: true
});

// Enforce that there can only be one receipt index document per student per academic year.
feeReceiptIndexSchema.index({ studentId: 1, academicYear: 1 }, { unique: true });

module.exports = mongoose.model("FeeReceiptIndex", feeReceiptIndexSchema);
