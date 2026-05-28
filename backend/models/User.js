const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// Question schema
const questionSchema = new mongoose.Schema({
    id: Number,
    category: String,
    difficulty: String,
    topic: String,
    question: String,
    expectedKeywords: [String],
    howToApproach: String,
    keyPointsToCover: [String],
    sampleIdealAnswer: String,
    followUpQuestions: [String],
    commonMistakes: [String]
});

// Resume schema
const resumeSchema = new mongoose.Schema({
    filename: String,
    originalName: String,
    resumeText: String,
    resumeAnalysis: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    },
    questions: [questionSchema],
    uploadedAt: {
        type: Date,
        default: Date.now
    }
});

// Interview session schema
const interviewSessionSchema = new mongoose.Schema({
    resumeId: mongoose.Schema.Types.ObjectId,
    resumeName: String,
    questions: [{
        questionId: Number,
        question: String,
        answer: String,
        feedback: String,
        score: Number,
        strengths: [String],
        improvements: [String],
        whatWasMissing: [String],
        howToImprove: String,
        improvedAnswerExample: String,
        category: String,
        topic: String
    }],
    overallScore: Number,
    overallFeedback: String,
    strengths: [String],
    weaknesses: [String],
    readiness: String,
    recommendedFocus: [String],
    completedAt: Date
});

// User schema
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    resumes: [resumeSchema],
    interviewSessions: [interviewSessionSchema]
}, {
    timestamps: true
});

// Hash password before saving
userSchema.pre("save", async function() {
    if (!this.isModified("password")) return;
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.comparePassword = async function(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// THIS IS CRITICAL - Make sure model is exported correctly
module.exports = mongoose.model("User", userSchema);