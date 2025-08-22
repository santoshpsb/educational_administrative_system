const User = require("../models/UserModel");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

  

// JWT Expiration times (from .env or defaults)
const JWT_ACCESS_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1h";
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || "3d";

// Cookie Expiration times (in milliseconds)
const JWT_ACCESS_COOKIE_EXPIRES_IN_MS = parseInt(process.env.JWT_ACCESS_COOKIE_EXPIRES_IN_MS || 3600000); // 1 hour
const JWT_REFRESH_COOKIE_EXPIRES_IN_MS = parseInt(process.env.JWT_REFRESH_COOKIE_EXPIRES_IN_MS || 259200000); // 3 days

// Helper function to generate tokens and set cookies
const generateAndSetTokens = (user, res) => {
  // Payload for both tokens
  const payload = {
    id: user._id,
    name: user.name,
    role: user.role,
  };

  // 1. Generate Access Token
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: JWT_ACCESS_EXPIRES_IN,
  });

  // 2. Generate Refresh Token
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
  });

  // Set Access Token as HTTP-only cookie
  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    maxAge: JWT_ACCESS_COOKIE_EXPIRES_IN_MS,
  });

  // Set Refresh Token as HTTP-only cookie
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    maxAge: JWT_REFRESH_COOKIE_EXPIRES_IN_MS,
  });

  return { accessToken, refreshToken }; // Return tokens if needed for response body (optional)
};

// Helper function to clear all authentication cookies
const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    path: "/",
  });
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    path: "/",
  });
};

// --- Login Controller Function ---
exports.loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Generate and set both access and refresh tokens
    generateAndSetTokens(user, res);

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// --- Logout Controller Function ---
exports.logoutUser = (req, res) => {
  clearAuthCookies(res); // Use helper to clear both cookies
  res.status(200).json({ message: "Logged out successfully" });
};

// --- Check Authentication Controller Function (with Token Rotation) ---
exports.checkAuth = async (req, res) => {
  const accessToken = req.cookies.accessToken;
  const refreshToken = req.cookies.refreshToken;

  let decodedAccess;
  let accessExpired = false;

  // 1. Try to verify Access Token
  if (accessToken) {
    try {
      decodedAccess = jwt.verify(accessToken, process.env.JWT_SECRET);
      // If access token is valid, return user info
      return res.status(200).json({
        isAuthenticated: true,
        name: decodedAccess.name,
        role: decodedAccess.role,
        id: decodedAccess.id,
        message: "Authenticated with access token",
      });
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        accessExpired = true; // Access token expired, proceed to check refresh token
        console.warn("Access token expired. Attempting refresh...");
      } else {
        // Access token is invalid for other reasons (malformed, wrong secret)
        console.error("Invalid access token:", err.message);
        clearAuthCookies(res); // Clear both tokens as something is wrong
        return res.status(403).json({ message: "Invalid session. Please log in again." });
      }
    }
  }

  // 2. If access token is missing or expired, try to use Refresh Token
  if (accessExpired || !accessToken) {
    if (!refreshToken) {
      console.warn("No refresh token found. Not authenticated.");
      clearAuthCookies(res);
      return res.status(401).json({ message: "Not authenticated. No refresh token." });
    }

    try {
      const decodedRefresh = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

      // If refresh token is valid, find the user and issue new tokens
      const user = await User.findById(decodedRefresh.id);
      if (!user) {
        console.error("User not found for refresh token ID:", decodedRefresh.id);
        clearAuthCookies(res);
        return res.status(403).json({ message: "User associated with refresh token not found. Please log in again." });
      }

      // Generate and set NEW access and refresh tokens (rotation)
      generateAndSetTokens(user, res);

      console.log("Tokens refreshed successfully.");
      return res.status(200).json({
        isAuthenticated: true,
        name: user.name,
        role: user.role,
        id: user._id,
        message: "Session refreshed. New tokens issued.",
      });

    } catch (err) {
      // Refresh token is expired or invalid
      console.error("Refresh token verification failed:", err.message);
      clearAuthCookies(res); // Clear all cookies to force re-login
      if (err.name === 'TokenExpiredError') {
          return res.status(403).json({ message: "Session expired. Please log in again." });
      } else {
          return res.status(403).json({ message: "Invalid session. Please log in again." });
      }
    }
  }

  // Fallback if no tokens are present at all
  console.warn("No tokens found. Not authenticated.");
  clearAuthCookies(res); // Ensure no partial tokens remain
  return res.status(401).json({ message: "Not authenticated." });
};

// --- Optional: Initial User Registration ---
exports.registerUser = async (req, res) => {
    const { email, password, name, role } = req.body;
    try {
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ message: "User with this email already exists." });
        }

        const newUser = new User({ email, password, name, role });
        await newUser.save();

        // After registration, log them in by generating and setting tokens
        generateAndSetTokens(newUser, res);

        res.status(201).json({
            message: "User registered successfully",
            user: {
                id: newUser._id,
                email: newUser.email,
                name: newUser.name,
                role: newUser.role
            }
        });

    } catch (error) {
        console.error("Registration error:", error);
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(val => val.message);
            return res.status(400).json({ message: messages.join(', ') });
        }
        res.status(500).json({ message: "Server error during registration" });
    }
};