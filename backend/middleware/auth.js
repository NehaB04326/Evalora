const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {

  try {

    // Get authorization header
    const authHeader = req.header("Authorization");

    // Check if token exists
    if (!authHeader) {

      return res.status(401).json({
        success: false,
        message: "No token provided",
      });
    }

    // Remove Bearer
    const token = authHeader.replace("Bearer ", "");

    // Verify token
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    // Store user info
    req.userId = decoded.userId;

    next();

  } catch (error) {

    console.log(error);

    res.status(401).json({
      success: false,
      message: "Please authenticate",
    });
  }
};

module.exports = authMiddleware;