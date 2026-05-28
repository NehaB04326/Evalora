const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const {
    analyzeResumeWithGroq,
    generateQuestionsWithGroq
} = require("../utils/groqAI");

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Upload and analyze resume
router.post("/upload", authMiddleware, upload.single("resume"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        console.log("\n📄 Processing:", req.file.originalname);

        // Extract text from PDF
        const pdfData = await pdfParse(req.file.buffer);
        const resumeText = pdfData.text;
        console.log("✅ PDF parsed, length:", resumeText.length);

        // Analyze resume with Groq
        const resumeAnalysis = await analyzeResumeWithGroq(resumeText);
        
        // Generate interview questions
        const questions = await generateQuestionsWithGroq(resumeAnalysis, resumeText);
        
        console.log(`📊 Generated ${questions.length} questions`);

        // Find user
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        // Save to database - ensure questions are saved properly
        const resumeEntry = {
            filename: req.file.originalname,
            originalName: req.file.originalname,
            resumeText: resumeText.substring(0, 5000),
            resumeAnalysis: resumeAnalysis,
            questions: questions.map(q => ({
                id: q.id,
                category: q.category,
                topic: q.topic,
                question: q.question,
                expectedKeywords: q.expectedKeywords || [],
                howToApproach: q.howToApproach,
                keyPointsToCover: q.keyPointsToCover,
                sampleIdealAnswer: q.sampleIdealAnswer
            })),
            uploadedAt: new Date()
        };

        user.resumes.push(resumeEntry);
        await user.save();
        
        console.log("✅ Resume saved with ID:", user.resumes[user.resumes.length - 1]._id);
        console.log("✅ Questions saved:", user.resumes[user.resumes.length - 1].questions.length);

        const resumeId = user.resumes[user.resumes.length - 1]._id;

        // Send response to frontend
        res.json({
            success: true,
            message: "Resume analyzed successfully with Groq AI",
            resumeId: resumeId,
            analysis: {
                skills: resumeAnalysis.technicalSkills || [],
                totalSkills: resumeAnalysis.technicalSkills?.length || 0,
                strengths: resumeAnalysis.keyStrengths || [],
                projectsCount: (resumeAnalysis.projects || []).length,
                summary: resumeAnalysis.summary || "Resume analyzed"
            },
            questions: questions.map(q => ({
                id: q.id,
                text: q.question,
                category: q.category,
                topic: q.topic,
                howToApproach: q.howToApproach,
                keyPointsToCover: q.keyPointsToCover,
                sampleIdealAnswer: q.sampleIdealAnswer
            }))
        });

    } catch (error) {
        console.error("❌ Error:", error);
        res.status(500).json({
            success: false,
            message: "Error processing resume",
            error: error.message
        });
    }
});

// Get user's all resumes with questions
router.get("/my-resumes", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("resumes");
        
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        
        console.log(`📋 Found ${user.resumes.length} resumes for user`);
        
        // Format the response to include all necessary data
        const formattedResumes = user.resumes.map(resume => {
            console.log(`📄 Resume: ${resume.originalName}, Questions: ${resume.questions?.length || 0}`);
            
            return {
                _id: resume._id,
                filename: resume.filename,
                originalName: resume.originalName,
                uploadedAt: resume.uploadedAt,
                resumeText: resume.resumeText,
                questions: resume.questions || [],
                resumeAnalysis: resume.resumeAnalysis || {},
                questionCount: resume.questions?.length || 0,
                skillsCount: resume.resumeAnalysis?.technicalSkills?.length || 0,
                skills: resume.resumeAnalysis?.technicalSkills || []
            };
        });
        
        res.json({
            success: true,
            resumes: formattedResumes
        });
        
    } catch (error) {
        console.error("Error fetching resumes:", error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get single resume by ID with full details
router.get("/:resumeId", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        
        const resume = user.resumes.id(req.params.resumeId);
        
        if (!resume) {
            return res.status(404).json({ success: false, message: "Resume not found" });
        }
        
        console.log(`📄 Returning resume: ${resume.originalName} with ${resume.questions?.length || 0} questions`);
        
        res.json({
            success: true,
            resume: {
                _id: resume._id,
                filename: resume.filename,
                originalName: resume.originalName,
                uploadedAt: resume.uploadedAt,
                resumeText: resume.resumeText,
                questions: resume.questions || [],
                resumeAnalysis: resume.resumeAnalysis || {}
            }
        });
        
    } catch (error) {
        console.error("Error fetching resume:", error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;