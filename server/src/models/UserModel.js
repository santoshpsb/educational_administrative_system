const mongoose = require("mongoose");
const bcrypt = require("bcrypt"); // For password hashing

const userSchema = new mongoose.Schema({
  // Email will be used for login, must be unique
  email: {
  type: String,
  required: [true, "Email is required"],
  unique: true,
  lowercase: true,
  trim: true,
  match: [/^\S+@\S+\.\S+$/, "Please enter a valid email address"]
},
  // Hashed password, not returned by default in queries
  password: {
    type: String,
    required: [true, "Password is required"],
    select: false, // Prevents the password from being returned in queries by default
  },
  // User's full name
  name: {
    type: String,
    required: [true, "Name is required"],
    trim: true,
  },
  // Role-based authorization for the portal
  role: {
    type: String,
    enum: {
      values: ["superadmin", "admin", "teacher"]
    },
    default: "admin",
    required: [true, "Role is required"],
  },
}); 

// Mongoose pre-save hook to hash the password before saving the user document
userSchema.pre("save", async function (next) {
  // Only hash the password if it has been modified (or is a new document)
  if (!this.isModified("password")) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Custom instance method to compare a plain-text password with the hashed password
userSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error(error);
  }
};

// Export the Mongoose model based on the schema
module.exports = mongoose.model("User", userSchema);