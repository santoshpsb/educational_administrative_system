const mongoose = require('mongoose');

const teacherSalarySchema = new mongoose.Schema({
  teacherId: {
    type: String,
    required: true,
    index: true // Index for efficient lookups by teacher ID
  },
  salaryMonth: {
    type: Date,
    required: true,
    index: true, // Index for date-based queries
    validate: {
      validator: function(v) {
        // Ensure the date is always the 1st of the month at UTC midnight
        // This standardizes storage for month-based queries
        return v.getUTCDate() === 1 &&
               v.getUTCHours() === 0 &&
               v.getUTCMinutes() === 0 &&
               v.getUTCSeconds() === 0 &&
               v.getUTCMilliseconds() === 0;
      },
      message: props => `Salary month date '${props.value}' must be the first day of the month at midnight UTC.`
    }
  },
   fixedSalary: {
    type: Number,
    required: [true, 'The fixed salary at the time of calculation is required.'],
    min: [0, 'Fixed salary cannot be negative.'],
  },
  workingDays: {
    type: Number,
    required: true,
    min: [0, 'Working days cannot be negative.'],
    max: [31, 'Working days cannot exceed 31.'], // Max possible days in a month
  },
  fullAbsents: {
    type: Number,
    required: true,
    min: [0, 'Full absents cannot be negative.'],
  },
  halfAbsents: {
    type: Number,
    required: true,
    min: [0, 'Half absents cannot be negative.'],
  },
  salaryPaid: {
    type: Number,
    required: true,
    min: [0, 'Salary paid cannot be negative.'],
  },
  // Derived fields: totalPresentDays, totalAbsentDays
  // These will be calculated and saved by the pre-save hook
  totalPresentDays: {
    type: Number,
    min: [0, 'Total present days cannot be negative.'],
  },
  totalAbsentDays: {
    type: Number,
    min: [0, 'Total absent days cannot be negative.'],
  }
}, {
  timestamps: true // Adds createdAt and updatedAt fields
});

// Compound index for efficient lookups by teacherId and salaryMonth
teacherSalarySchema.index({ teacherId: 1, salaryMonth: 1 }, { unique: true });

// Pre-save hook to calculate derived fields (totalPresentDays, totalAbsentDays)
// This ensures data consistency.
teacherSalarySchema.pre('save', function(next) {
  // Check if any of the contributing fields have been modified or if it's a new document
  if (this.isModified('workingDays') || this.isModified('fullAbsents') || this.isModified('halfAbsents') || this.isNew) {
    const totalAbsentDaysCalc = this.fullAbsents + (this.halfAbsents * 0.5);
    const totalPresentDaysCalc = this.workingDays - totalAbsentDaysCalc;

    this.totalAbsentDays = Math.max(0, parseFloat(totalAbsentDaysCalc.toFixed(2))); // Ensure non-negative and float precision
    this.totalPresentDays = Math.max(0, parseFloat(totalPresentDaysCalc.toFixed(2))); // Ensure non-negative and float precision

    // Optional: Add a check to prevent saving if derived days are illogical
    if (this.totalPresentDays > this.workingDays) {
      return next(new Error('Calculated present days exceed total working days.'));
    }
  }
  next();
});

module.exports = mongoose.model('TeacherSalary', teacherSalarySchema);