const jwt = require("jsonwebtoken");

/**
 * Middleware to check if the authenticated user has an 'admin' role.
 * This middleware should be used AFTER the authenticateUser middleware,
 * as it relies on `req.user` being populated with the decoded token payload.
 */
const checkAdminRole = (req, res, next) => {
    // Ensure that authenticateUser middleware has run and populated req.user
    // If req.user is not present, it means the user is not authenticated,
    // or authenticateUser middleware was not applied before this one.
    if (!req.user) {
        console.warn("Authorization failed: req.user not found. Is authenticateUser middleware applied?");
        // Return 401 as the user's authentication status cannot be determined
        return res.status(401).json({ message: "Unauthorized: User not authenticated." });
    }

    // Check if the user's role is 'admin'
    if (req.user.role !== "admin" && req.user.role !== "superadmin") {
        console.warn(`Authorization failed: User '${req.user.name}' (ID: ${req.user.id}) with role '${req.user.role}' attempted admin-only access.`);
        // Return 403 Forbidden if the user does not have the required role
        return res.status(403).json({ message: "Access denied: Requires Admin or SuperAdmin role." });
    }

    // If the user has the 'admin' or 'superadmin' role, proceed to the next middleware/route handler
    next();
};

module.exports = checkAdminRole;
