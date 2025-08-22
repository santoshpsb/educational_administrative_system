const jwt = require("jsonwebtoken");

/**
 * Middleware to authenticate user based on the presence and validity of the accessToken cookie.
 * If the accessToken is valid, it decodes the token and attaches the user payload to req.user.
 * If the accessToken is missing or invalid/expired, it sends an appropriate error response.
 *
 * This middleware expects the accessToken to be present for protected routes.
 * Token refresh logic is handled by the /api/auth/check-auth endpoint, which the frontend
 * calls proactively. If this middleware fails, it means the current access token is invalid,
 * and the frontend should be prompted to re-authenticate (via global logout).
 */
const authenticateUser = (req, res, next) => {
    // Get the accessToken from the cookies
    const accessToken = req.cookies.accessToken;

    // If no access token is found, the user is not authenticated for this request.
    if (!accessToken) {
        console.warn("Authentication failed: No access token found.");
        return res.status(401).json({ message: "No authentication token provided. Please log in." });
    }

    try {
        // Verify the accessToken using the JWT_SECRET
        const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);

        // Attach the decoded user payload (id, name, role) to the request object.
        // Using 'req.user' is a common convention in Express applications.
        req.user = decoded;

        // Proceed to the next middleware or route handler
        next();
    } catch (err) {
        // Handle different types of JWT verification errors
        if (err.name === 'TokenExpiredError') {
            console.warn("Authentication failed: Access token expired.");
            // A 403 (Forbidden) is often used for expired but otherwise valid tokens,
            // indicating that the client needs to refresh or re-authenticate.
            return res.status(403).json({ message: "Session expired. Please log in again." });
        } else {
            console.error("Authentication failed: Invalid access token.", err.message);
            // For any other invalid token reason (e.g., malformed, wrong signature)
            return res.status(403).json({ message: "Invalid session. Please log in again." });
        }
    }
};

module.exports = authenticateUser;
