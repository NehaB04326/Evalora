const express = require("express");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const {
    evaluateAnswerWithGroq,
    generateOverallAnalysisWithGroq
} = require("../utils/groqAI");

const router = express.Router();

// Submit answer for evaluation
router.post("/submit-answer", authMiddleware, async (req, res) => {
    try {
        const { resumeId, questionId, question, answer, expectedKeywords } = req.body;
        
        console.log(`\n📝 Evaluating answer for question ${questionId}`);
        
        if (!answer || answer.trim().length < 30) {
            return res.status(400).json({
                success: false,
                message: "Please provide a more detailed answer (minimum 30 characters)",
                score: 3,
                feedback: "Your answer is too short. Provide more details and specific examples.",
                strengths: [],
                improvements: ["Elaborate more on your answer", "Include specific examples"],
                whatWasMissing: ["Specific details", "Examples from experience"],
                howToImprove: "Expand your answer with specific examples from your projects",
                improvedAnswerExample: "In my previous role, I worked on a project where..."
            });
        }
        
        const user = await User.findById(req.userId);
        const resume = user.resumes.id(resumeId);
        
        if (!resume) {
            return res.status(404).json({ success: false, message: "Resume not found" });
        }
        
        // Get the question object
        const questionObj = resume.questions.find(q => q.id == questionId);
        
        // Evaluate with Groq
        const evaluation = await evaluateAnswerWithGroq(
            { 
                question, 
                expectedKeywords: expectedKeywords || questionObj?.expectedKeywords || [],
                howToApproach: questionObj?.howToApproach,
                keyPointsToCover: questionObj?.keyPointsToCover,
                sampleIdealAnswer: questionObj?.sampleIdealAnswer
            },
            answer,
            resume.resumeText
        );
        
        // Find or create interview session
        let session = user.interviewSessions?.find(s => s.resumeId?.toString() === resumeId);
        if (!session) {
            session = {
                resumeId: resumeId,
                resumeName: resume.originalName,
                questions: [],
                completedAt: null
            };
            if (!user.interviewSessions) user.interviewSessions = [];
            user.interviewSessions.push(session);
            session = user.interviewSessions[user.interviewSessions.length - 1];
        }
        
        // Save answer with evaluation
        session.questions.push({
            questionId: questionId,
            question: question,
            answer: answer,
            feedback: evaluation.feedback,
            score: evaluation.score,
            strengths: evaluation.strengths,
            improvements: evaluation.improvements,
            whatWasMissing: evaluation.whatWasMissing,
            howToImprove: evaluation.howToImprove,
            improvedAnswerExample: evaluation.improvedAnswerExample,
            category: questionObj?.category,
            topic: questionObj?.topic
        });
        
        await user.save();
        
        res.json({
            success: true,
            score: evaluation.score,
            feedback: evaluation.feedback,
            strengths: evaluation.strengths || [],
            improvements: evaluation.improvements || [],
            whatWasMissing: evaluation.whatWasMissing || [],
            howToImprove: evaluation.howToImprove || "",
            improvedAnswerExample: evaluation.improvedAnswerExample || ""
        });
        
    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Complete interview and save to history
router.post("/complete-interview", authMiddleware, async (req, res) => {
    try {
        const { resumeId } = req.body;
        
        const user = await User.findById(req.userId);
        const resume = user.resumes.id(resumeId);
        const session = user.interviewSessions?.find(s => s.resumeId?.toString() === resumeId);
        
        if (!session || !session.questions.length) {
            return res.status(404).json({ success: false, message: "No interview found" });
        }
        
        // Calculate average score
        const avgScore = session.questions.reduce((sum, q) => sum + (q.score || 0), 0) / session.questions.length;
        
        // Generate overall analysis with Groq
        const analysis = await generateOverallAnalysisWithGroq(
            {
                averageScore: avgScore,
                questionScores: session.questions.map(q => ({ score: q.score, question: q.question }))
            },
            resume.resumeAnalysis
        );
        
        // Update session with analysis
        session.overallScore = analysis.overallScore;
        session.overallFeedback = analysis.detailedFeedback;
        session.strengths = analysis.strengths;
        session.weaknesses = analysis.weaknesses;
        session.readiness = analysis.readiness;
        session.recommendedFocus = analysis.recommendedFocus;
        session.completedAt = new Date();
        
        await user.save();
        
        res.json({
            success: true,
            overallScore: analysis.overallScore,
            overallFeedback: analysis.detailedFeedback,
            strengths: analysis.strengths,
            weaknesses: analysis.weaknesses,
            readiness: analysis.readiness,
            recommendedFocus: analysis.recommendedFocus,
            actionPlan: analysis.actionPlan,
            sessionId: session._id,
            questionScores: session.questions.map(q => ({
                question: q.question,
                score: q.score,
                feedback: q.feedback
            }))
        });
        
    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get all interview history for user
router.get("/history", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("interviewSessions");
        
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        
        const history = (user.interviewSessions || [])
            .filter(session => session.completedAt)
            .sort((a, b) => b.completedAt - a.completedAt)
            .map(session => ({
                id: session._id,
                resumeName: session.resumeName,
                date: session.completedAt,
                overallScore: session.overallScore || 0,
                questionCount: session.questions.length,
                readiness: session.readiness || "Not rated"
            }));
        
        res.json({ success: true, history });
        
    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get specific interview session details for revision
router.get("/session/:sessionId", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        
        const session = user.interviewSessions.id(req.params.sessionId);
        
        if (!session) {
            return res.status(404).json({ success: false, message: "Session not found" });
        }
        
        // Get the original resume to access questions with guidance
        const resume = user.resumes.id(session.resumeId);
        
        res.json({
            success: true,
            session: {
                id: session._id,
                resumeName: session.resumeName,
                completedAt: session.completedAt,
                overallScore: session.overallScore,
                overallFeedback: session.overallFeedback,
                strengths: session.strengths,
                weaknesses: session.weaknesses,
                readiness: session.readiness,
                recommendedFocus: session.recommendedFocus,
                questions: session.questions.map(q => ({
                    id: q.questionId,
                    text: q.question,
                    answer: q.answer,
                    score: q.score,
                    feedback: q.feedback,
                    strengths: q.strengths,
                    improvements: q.improvements,
                    whatWasMissing: q.whatWasMissing,
                    howToImprove: q.howToImprove,
                    improvedAnswerExample: q.improvedAnswerExample,
                    category: q.category,
                    topic: q.topic
                })),
                guidance: resume?.questions || []
            }
        });
        
    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get original questions for a resume (for practice without answering)
router.get("/resume-questions/:resumeId", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        const resume = user.resumes.id(req.params.resumeId);
        
        if (!resume) {
            return res.status(404).json({ success: false, message: "Resume not found" });
        }
        
        res.json({
            success: true,
            resumeId: resume._id,
            resumeName: resume.originalName,
            questions: resume.questions.map(q => ({
                id: q.id,
                category: q.category,
                topic: q.topic,
                question: q.question,
                howToApproach: q.howToApproach,
                keyPointsToCover: q.keyPointsToCover,
                sampleIdealAnswer: q.sampleIdealAnswer,
                expectedKeywords: q.expectedKeywords
            }))
        });
        
    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;