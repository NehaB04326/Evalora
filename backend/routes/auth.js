const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

// TEST ROUTE
router.get("/test", (req, res) => {
  res.json({
    success: true,
    message: "Auth route working",
  });
});

// GENERATE JWT TOKEN
const generateToken = (user) => {

  return jwt.sign(
    {
      userId: user._id,
      email: user.email,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );
};

// REGISTER
router.post("/register", async (req, res) => {

  try {

    const { name, email, password } = req.body;

    // CHECK FIELDS
    if (!name || !email || !password) {

      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // PASSWORD LENGTH
    if (password.length < 6) {

      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    // CHECK USER EXISTS
    const existingUser = await User.findOne({ email });

    if (existingUser) {

      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    // CREATE USER
    const user = await User.create({
      name,
      email,
      password,
    });

    // GENERATE TOKEN
    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (error) {

    console.log("REGISTER ERROR:");
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
});

// LOGIN
router.post("/login", async (req, res) => {

  try {

    const { email, password } = req.body;

    // VALIDATION
    if (!email || !password) {

      return res.status(400).json({
        success: false,
        message: "Email and password required",
      });
    }

    // FIND USER
    const user = await User.findOne({ email });

    // USER NOT FOUND
    if (!user) {

      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    console.log("Entered Password:", password);
    console.log("Stored Hash:", user.password);

    // CHECK PASSWORD
    const isMatch = await user.comparePassword(password);

    console.log("Password Match:", isMatch);

    // INVALID PASSWORD
    if (!isMatch) {

      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // GENERATE TOKEN
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (error) {

    console.log("LOGIN ERROR:");
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
});

module.exports = router;