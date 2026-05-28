const { GoogleGenerativeAI } = require("@google/generative-ai");
const vectorService = require("../services/vectorService");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const MODEL = "gemini-1.5-pro"; // Using latest model for better quality

// ============ COMPREHENSIVE RESUME ANALYSIS ============
async function analyzeResumeWithAI(resumeText) {
  try {
    console.log("🔍 Deep analyzing resume with Gemini...");
    
    const model = genAI.getGenerativeModel({ model: MODEL });
    
    const prompt = `
You are a SENIOR TECHNICAL INTERVIEWER at Google. Analyze this resume with EXTREME DETAIL.

Resume Text:
${resumeText.substring(0, 15000)}

Return COMPREHENSIVE JSON with this EXACT structure:

{
  "personalInfo": {
    "name": "",
    "email": "",
    "totalExperience": 0,
    "currentRole": "",
    "targetLevel": "Entry/Junior/Mid/Senior/Staff"
  },
  "technicalSkills": {
    "expert": ["skills with 3+ years or deep expertise"],
    "intermediate": ["skills with 1-2 years experience"],
    "familiar": ["skills mentioned but less depth"],
    "allSkills": []
  },
  "softSkills": [],
  "workExperience": [
    {
      "title": "",
      "company": "",
      "duration": "",
      "technologies": [],
      "responsibilities": [],
      "achievements": [],
      "impact": "quantifiable impact",
      "scale": "team size, users, data volume"
    }
  ],
  "education": {
    "degree": "",
    "field": "",
    "university": "",
    "year": "",
    "relevantCourses": []
  },
  "projects": [
    {
      "name": "",
      "technologies": [],
      "description": "",
      "architecture": "system design pattern",
      "challenges": ["technical challenge 1", "challenge 2"],
      "solutions": ["how you solved each challenge"],
      "impact": "quantifiable results",
      "scale": "users/data/transactions",
      "teamSize": 0,
      "myRole": "",
      "githubUrl": "",
      "liveUrl": ""
    }
  ],
  "certifications": [],
  "achievements": [],
  "strengths": {
    "technical": [],
    "soft": [],
    "unique": []
  },
  "weaknesses": {
    "technical": [],
    "experience": [],
    "resumeGaps": []
  },
  "atsScore": 0,
  "resumeQuality": "Excellent/Good/Average/Needs Improvement",
  "suggestedImprovements": [],
  "questionComplexity": "Easy/Medium/Hard/Mixed",
  "recommendedQuestionCount": 8
}

Be THOROUGH. Extract EVERYTHING. Rate ATS score 0-100.`
    };

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const cleaned = text.replace(/```json|```/g, "").trim();
    const analysis = JSON.parse(cleaned);
    
    console.log(`✅ ATS Score: ${analysis.atsScore}/100`);
    console.log(`✅ Expert skills: ${analysis.technicalSkills?.expert?.length || 0}`);
    console.log(`✅ Projects found: ${analysis.projects?.length || 0}`);
    
    return analysis;
    
  } catch (error) {
    console.error("Resume analysis error:", error);
    return getDeepFallbackAnalysis(resumeText);
  }
}

// ============ DYNAMIC QUESTION GENERATION ============
async function generateIntelligentQuestions(resumeData, resumeChunks) {
  try {
    console.log("🎯 Generating DYNAMIC resume-specific questions...");
    
    const model = genAI.getGenerativeModel({ model: MODEL });
    const context = resumeChunks.map(chunk => chunk.text).join('\n\n').substring(0, 6000);
    
    // Calculate dynamic question count based on resume depth
    const projectCount = resumeData.projects?.length || 0;
    const skillCount = resumeData.technicalSkills?.allSkills?.length || 0;
    const expCount = resumeData.workExperience?.length || 0;
    
    // Dynamic question count: 6-12 questions based on resume richness
    let questionCount = Math.min(12, Math.max(6, Math.floor((projectCount * 2) + (skillCount / 3) + (expCount * 1.5))));
    questionCount = Math.min(questionCount, 12); // Cap at 12
    
    console.log(`📊 Resume richness: ${projectCount} projects, ${skillCount} skills, ${expCount} experiences`);
    console.log(`🎯 Generating ${questionCount} dynamic questions`);
    
    const prompt = `
You are a SENIOR ENGINEERING INTERVIEWER at a FAANG company. Create a COMPLETE interview for this candidate.

RESUME DATA:
${JSON.stringify(resumeData, null, 2)}

RESUME CONTEXT:
${context}

Generate EXACTLY ${questionCount} interview questions distributed as:

- 30% Technical Deep Dive (questions about their specific skills/technologies)
- 25% Project Deep Dive (questions about their actual projects from resume)
- 20% System Design/Architecture (based on project scale)
- 15% Behavioral/Leadership (based on experience level)
- 10% Problem Solving (custom scenarios based on their domain)

CRITICAL RULES:
1. EVERY question MUST reference something SPECIFIC from their resume
2. Use ACTUAL project names: "${resumeData.projects?.map(p => p.name).join('", "') || 'their projects'}"
3. Use ACTUAL skills: "${resumeData.technicalSkills?.allSkills?.slice(0,5).join(', ') || 'their skills'}"
4. Use ACTUAL companies: "${resumeData.workExperience?.map(w => w.company).join(', ') || 'their companies'}"
5. Questions should be UNIQUE to THIS candidate - no one else would get these exact questions
6. Difficulty should match their experience level (${resumeData.personalInfo?.targetLevel || 'Mid'} level)

Return EXACT JSON array:

[
  {
    "id": 1,
    "category": "Technical Deep Dive/Project Deep Dive/System Design/Behavioral/Problem Solving",
    "difficulty": "Easy/Medium/Hard/Expert",
    "topic": "Specific technology or concept",
    "question": "DETAILED question referencing their specific project/skill/experience",
    "expectedKeywords": ["keyword1", "keyword2", "keyword3"],
    "followUpQuestions": ["If they answer well, ask this", "If they struggle, ask this"],
    "hints": ["Hint 1", "Hint 2"],
    "timeToAnswer": "3-5 minutes",
    "scoringRubric": {
      "excellent": "What an 9-10 answer includes (specific metrics, architecture decisions, trade-offs)",
      "good": "What a 7-8 answer includes (good structure, some specifics)",
      "average": "What a 5-6 answer includes (basic answer, missing depth)",
      "poor": "What a 0-4 answer includes (vague, off-topic, too short)"
    }
  }
]`

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const cleaned = text.replace(/```json|```/g, "").trim();
    let questions = JSON.parse(cleaned);
    
    // Ensure we have the right number of questions
    if (!Array.isArray(questions)) questions = [];
    if (questions.length < questionCount) {
      console.log(`⚠️ Only got ${questions.length} questions, adding fallbacks`);
      const fallbacks = getDynamicFallbackQuestions(resumeData, questionCount - questions.length);
      questions = [...questions, ...fallbacks];
    }
    
    // Enhance questions with additional metadata
    questions = questions.map((q, idx) => ({
      id: q.id || idx + 1,
      category: q.category || "Technical",
      difficulty: q.difficulty || determineDifficulty(resumeData, idx),
      topic: q.topic || resumeData.technicalSkills?.allSkills?.[idx % (resumeData.technicalSkills?.allSkills?.length || 5)] || "Technical",
      question: q.question,
      expectedKeywords: q.expectedKeywords || [],
      followUpQuestions: q.followUpQuestions || [],
      hints: q.hints || [],
      timeToAnswer: q.timeToAnswer || "3-5 minutes",
      scoringRubric: q.scoringRubric || {
        excellent: "Specific example, measurable impact, clear structure",
        good: "Good example with some metrics",
        average: "Basic answer missing specifics",
        poor: "Too vague or off-topic"
      },
      howToApproach: generateHowToApproach(q.category, q.topic),
      keyPointsToCover: generateKeyPoints(q.category),
      sampleIdealAnswer: generateSampleAnswer(q, resumeData)
    }));
    
    console.log(`✅ Generated ${questions.length} dynamic, resume-specific questions`);
    return questions;
    
  } catch (error) {
    console.error("Question generation error:", error);
    return getDynamicFallbackQuestions(resumeData, 8);
  }
}

// ============ ENHANCED ANSWER EVALUATION ============
async function evaluateAnswerIntelligently(question, answer, resumeContext, questionContext) {
  try {
    console.log("📊 Evaluating answer with detailed rubric...");
    
    const model = genAI.getGenerativeModel({ model: MODEL });
    
    const prompt = `
You are a SENIOR INTERVIEWER at a top tech company. Evaluate this answer STRICTLY.

QUESTION DETAILS:
- Question: ${question.question}
- Category: ${question.category || "Technical"}
- Difficulty: ${question.difficulty || "Medium"}
- Expected Keywords: ${JSON.stringify(question.expectedKeywords || [])}
- Scoring Rubric: ${JSON.stringify(question.scoringRubric || {})}

CANDIDATE'S ANSWER: "${answer}"

RESUME CONTEXT: ${resumeContext.substring(0, 2000)}

Evaluate using these criteria:

Technical Accuracy (0-3 points):
- 3: Perfect technical understanding
- 2: Mostly correct with minor errors
- 1: Significant technical gaps
- 0: Completely wrong

Specificity & Examples (0-3 points):
- 3: Excellent specific examples with metrics
- 2: Good examples but missing metrics
- 1: Generic examples
- 0: No examples

Communication & Structure (0-2 points):
- 2: Clear, logical, easy to follow
- 1: Somewhat organized
- 0: Disorganized or unclear

Relevance (0-2 points):
- 2: Directly answers the question
- 1: Partially answers
- 0: Off-topic

Return DETAILED JSON:
{
  "score": number (0-10),
  "scores": {
    "technical": 0-3,
    "specificity": 0-3,
    "communication": 0-2,
    "relevance": 0-2
  },
  "level": "Excellent/Good/Average/Poor",
  "detailedFeedback": "Specific, actionable feedback (2-3 sentences)",
  "strengths": ["Specific strength 1", "Strength 2", "Strength 3"],
  "weaknesses": ["Specific weakness 1", "Weakness 2"],
  "whatWasMissing": ["Keyword or concept they missed", "Example they should have given"],
  "howToImprove": "Step-by-step guidance to improve this specific answer",
  "improvedAnswerExample": "Rewrite their answer to be excellent",
  "comparisonToIdeal": "How far from ideal answer (1-10)",
  "estimatedLevel": "Entry/Junior/Mid/Senior/Staff"
}`

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const cleaned = text.replace(/```json|```/g, "").trim();
    const evaluation = JSON.parse(cleaned);
    
    console.log(`✅ Score: ${evaluation.score}/10 | Level: ${evaluation.level}`);
    return evaluation;
    
  } catch (error) {
    console.error("Evaluation error:", error);
    return getSmartEvaluationFallback(question, answer);
  }
}

// ============ COMPREHENSIVE PERFORMANCE ANALYSIS ============
async function generateOverallAnalysis(interviewData, resumeData) {
  try {
    console.log("📈 Generating comprehensive performance analysis...");
    
    const model = genAI.getGenerativeModel({ model: MODEL });
    
    const avgScore = interviewData.averageScore || 0;
    const questionCount = interviewData.questionScores?.length || 0;
    
    const prompt = `
You are a CAREER COACH AND TECHNICAL RECRUITER. Create a DETAILED interview performance report.

PERFORMANCE DATA:
- Average Score: ${avgScore}/10
- Questions Answered: ${questionCount}
- Question Scores: ${JSON.stringify(interviewData.questionScores || [])}

RESUME SUMMARY:
${JSON.stringify(resumeData, null, 2)}

Return COMPREHENSIVE JSON:
{
  "overallScore": ${avgScore},
  "percentile": "Top X% of candidates at this experience level",
  "estimatedOfferChance": "Low/Medium/High",
  "strengths": ["Detailed strength 1", "Strength 2", "Strength 3", "Strength 4"],
  "weaknesses": ["Detailed weakness 1", "Weakness 2", "Weakness 3"],
  "detailedFeedback": "2-3 paragraph comprehensive feedback",
  "readiness": "Ready/Almost Ready/Needs Significant Work",
  "recommendedFocus": {
    "technical": ["Concept 1", "Concept 2", "Concept 3"],
    "behavioral": ["Area 1", "Area 2"],
    "systemDesign": ["Topic 1", "Topic 2"]
  },
  "studyPlan": {
    "week1": ["Task 1", "Task 2", "Task 3"],
    "week2": ["Task 1", "Task 2", "Task 3"],
    "week3": ["Task 1", "Task 2", "Task 3"],
    "week4": ["Task 1", "Task 2", "Task 3"]
  },
  "resources": {
    "books": ["Book 1", "Book 2"],
    "courses": ["Course 1", "Course 2"],
    "websites": ["Website 1", "Website 2"]
  },
  "targetCompanies": ["Company 1", "Company 2", "Company 3"],
  "salaryRange": "Expected range based on performance",
  "weakestAreas": ["Area 1", "Area 2"],
  "strongestAreas": ["Area 1", "Area 2"],
  "actionPlan": "5 specific, actionable steps",
  "mockInterviewRecommendation": "Specific areas for next mock interview"
}`

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const cleaned = text.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
    
  } catch (error) {
    console.error("Analysis error:", error);
    return getComprehensiveAnalysisFallback(interviewData, resumeData);
  }
}

// ============ HELPER FUNCTIONS ============

function determineDifficulty(resumeData, questionIndex) {
  const level = resumeData.personalInfo?.targetLevel || "Mid";
  const difficulties = ["Easy", "Medium", "Medium", "Hard", "Hard", "Expert"];
  if (level === "Entry") return difficulties[questionIndex % 3];
  if (level === "Junior") return difficulties[questionIndex % 4];
  if (level === "Senior") return difficulties[questionIndex % 5];
  return difficulties[questionIndex % difficulties.length];
}

function generateHowToApproach(category, topic) {
  const approaches = {
    "Technical Deep Dive": `1. Start with your overall experience with ${topic}\n2. Mention 1-2 specific projects where you used it\n3. Explain the technical challenges you faced\n4. Describe your solution in detail\n5. Share measurable results or impact`,
    "Project Deep Dive": `1. Briefly describe the project goal\n2. Explain your specific role and responsibilities\n3. Discuss technical decisions and trade-offs\n4. Share challenges and how you overcame them\n5. Highlight the impact and what you learned`,
    "System Design": `1. Start with requirements and constraints\n2. Draw high-level architecture\n3. Explain each component choice\n4. Discuss scaling considerations\n5. Mention trade-offs and alternatives`,
    "Behavioral": `Use the STAR method:\n- Situation: Set the context\n- Task: What needed to be done\n- Action: What YOU did specifically\n- Result: Measurable outcome`,
    "Problem Solving": `1. Clarify the problem requirements\n2. Think out loud about approaches\n3. Discuss trade-offs of each approach\n4. Implement the optimal solution\n5. Test with edge cases`
  };
  return approaches[category] || approaches["Technical Deep Dive"];
}

function generateKeyPoints(category) {
  const keyPoints = {
    "Technical Deep Dive": ["Specific project example", "Technologies used", "Challenges faced", "Your solution", "Measurable results"],
    "Project Deep Dive": ["Project goal", "Your role", "Technical decisions", "Team collaboration", "Impact metrics"],
    "System Design": ["Requirements", "High-level architecture", "Component choices", "Scalability", "Trade-offs"],
    "Behavioral": ["Situation context", "Your specific task", "Actions you took", "Challenges overcome", "Quantifiable result"],
    "Problem Solving": ["Problem understanding", "Approach options", "Trade-off analysis", "Implementation", "Testing strategy"]
  };
  return keyPoints[category] || keyPoints["Technical Deep Dive"];
}

function generateSampleAnswer(question, resumeData) {
  const project = resumeData.projects?.[0];
  const skill = resumeData.technicalSkills?.allSkills?.[0];
  
  if (question.category === "Technical Deep Dive" && skill) {
    return `In my [Project Name] project, I used ${skill} to solve [specific problem]. The main challenge was [challenge]. I implemented [solution] by [technical details]. This resulted in [measurable outcome like "40% performance improvement"]. I also learned [key takeaway].`;
  }
  
  if (question.category === "Project Deep Dive" && project) {
    return `${project.name} was a [brief description]. My role was [specific role]. I used ${project.technologies?.join(', ') || 'various technologies'} to [achieve goal]. The biggest challenge was [challenge], which I solved by [solution]. The project resulted in [impact].`;
  }
  
  return "A strong answer would include a specific example from your experience, explain your role and actions, and share measurable results.";
}

// ============ FALLBACK FUNCTIONS ============

function getDeepFallbackAnalysis(resumeText) {
  // Extract basic skills from text
  const skills = [];
  const commonSkills = ['JavaScript', 'Python', 'Java', 'React', 'Node.js', 'MongoDB', 'SQL', 'AWS', 'Docker', 'Git'];
  for (const skill of commonSkills) {
    if (resumeText.toLowerCase().includes(skill.toLowerCase())) {
      skills.push(skill);
    }
  }
  
  return {
    personalInfo: { totalExperience: "Not specified", targetLevel: "Junior" },
    technicalSkills: { expert: [], intermediate: skills.slice(0,3), familiar: skills.slice(3), allSkills: skills },
    softSkills: ["Communication", "Problem Solving"],
    workExperience: [],
    projects: [],
    atsScore: 50,
    resumeQuality: "Average",
    recommendedQuestionCount: 6
  };
}

function getDynamicFallbackQuestions(resumeData, count) {
  const skills = resumeData.technicalSkills?.allSkills || [];
  const projects = resumeData.projects || [];
  const questions = [];
  
  const categories = ["Technical Deep Dive", "Project Deep Dive", "System Design", "Behavioral", "Problem Solving"];
  
  for (let i = 0; i < count; i++) {
    const category = categories[i % categories.length];
    let question = "";
    
    if (category === "Technical Deep Dive" && skills[i % skills.length]) {
      const skill = skills[i % skills.length];
      question = `Explain your deep understanding of ${skill}. What's the most complex problem you've solved using it, and what was the impact?`;
    } else if (category === "Project Deep Dive" && projects[i % projects.length]) {
      const project = projects[i % projects.length];
      question = `Walk me through the architecture of ${project.name}. What were your key design decisions and trade-offs?`;
    } else if (category === "System Design") {
      question = "How would you design a scalable system to handle 1 million users? Walk me through your approach.";
    } else if (category === "Behavioral") {
      question = "Describe a time you had a technical disagreement. How did you resolve it and what did you learn?";
    } else {
      question = "Tell me about the hardest technical problem you've solved. What was your process and what was the outcome?";
    }
    
    questions.push({
      id: i + 1,
      category: category,
      difficulty: ["Easy", "Medium", "Hard"][i % 3],
      topic: skills[i % skills.length] || "Technical",
      question: question,
      expectedKeywords: ["experience", "challenge", "solution", "impact"],
      followUpQuestions: ["How would you do it differently?", "What alternative approaches did you consider?"],
      hints: ["Think about a specific project", "Include measurable results"],
      timeToAnswer: "3-5 minutes",
      scoringRubric: {
        excellent: "Specific example with metrics",
        good: "Good example with some details",
        average: "Basic answer missing specifics",
        poor: "Too vague"
      },
      howToApproach: generateHowToApproach(category, skills[i % skills.length] || "technology"),
      keyPointsToCover: generateKeyPoints(category),
      sampleIdealAnswer: generateSampleAnswer({ category }, resumeData)
    });
  }
  
  return questions;
}

function getSmartEvaluationFallback(question, answer) {
  let score = 5;
  let feedback = "";
  let strengths = [];
  let weaknesses = [];
  
  if (answer.length < 50) {
    score = 3;
    feedback = "Your answer is too short. Interviewers expect detailed responses with specific examples.";
    weaknesses.push("Answer too brief");
    weaknesses.push("Missing specific examples");
  } else if (answer.length < 150) {
    score = 5;
    feedback = "Good start! Add more specific details and measurable outcomes to strengthen your answer.";
    strengths.push("Answered the main question");
    weaknesses.push("Could add more specific examples");
  } else if (answer.length > 200) {
    score = 7;
    feedback = "Good detailed answer! To make it excellent, add more structure and quantify your achievements.";
    strengths.push("Good level of detail");
    strengths.push("Provided specific information");
    weaknesses.push("Could improve structure");
  } else {
    score = 6;
    feedback = "Decent answer. Focus on structuring with STAR method and adding metrics.";
  }
  
  return {
    score: score,
    scores: { technical: 2, specificity: 2, communication: 2, relevance: 2 },
    level: score >= 8 ? "Good" : score >= 6 ? "Average" : "Needs Improvement",
    detailedFeedback: feedback,
    strengths: strengths.length ? strengths : ["Attempted to answer"],
    weaknesses: weaknesses.length ? weaknesses : ["Need more specific details"],
    whatWasMissing: ["Specific examples", "Measurable outcomes"],
    howToImprove: "Use the STAR method: Situation, Task, Action, Result. Include specific metrics.",
    improvedAnswerExample: "In my project [Project Name], I faced [challenge]. I solved it by [solution], which resulted in [measurable improvement].",
    comparisonToIdeal: 5,
    estimatedLevel: "Junior"
  };
}

function getComprehensiveAnalysisFallback(interviewData, resumeData) {
  const avgScore = interviewData.averageScore || 6;
  return {
    overallScore: avgScore,
    percentile: avgScore >= 8 ? "Top 20%" : avgScore >= 6 ? "Top 50%" : "Bottom 30%",
    estimatedOfferChance: avgScore >= 7 ? "Medium" : "Low",
    strengths: ["Answered all questions", "Showed effort"],
    weaknesses: ["Need more specific examples", "Add measurable outcomes"],
    detailedFeedback: `You scored ${avgScore}/10 on average. Focus on providing detailed answers with specific examples from your experience. Use the STAR method for behavioral questions.`,
    readiness: avgScore >= 7 ? "Almost Ready" : "Needs Work",
    recommendedFocus: {
      technical: ["Practice with more complex problems", "Review fundamentals"],
      behavioral: ["Prepare 5 STAR stories", "Practice with mock interviews"],
      systemDesign: ["Study scalability concepts", "Learn about databases"]
    },
    studyPlan: {
      week1: ["Practice 10 technical questions", "Review your resume projects"],
      week2: ["Prepare 5 behavioral stories", "Do 2 mock interviews"],
      week3: ["Study system design basics", "Practice with friends"],
      week4: ["Full mock interview", "Review weak areas"]
    },
    resources: {
      books: ["Cracking the Coding Interview", "System Design Interview"],
      courses: ["Algorithms on Coursera", "System Design on YouTube"],
      websites: ["LeetCode", "Pramp", "Interviewing.io"]
    },
    targetCompanies: ["Mid-size tech companies", "Startups"],
    salaryRange: avgScore >= 7 ? "$80k-110k" : "$60k-80k",
    weakestAreas: ["Technical depth", "Specific examples"],
    strongestAreas: ["Communication", "Effort"],
    actionPlan: "1. Practice 3 questions daily. 2. Prepare specific project examples. 3. Do weekly mock interviews.",
    mockInterviewRecommendation: "Focus on technical deep dives and providing specific metrics"
  };
}

module.exports = {
  analyzeResumeWithAI,
  generateIntelligentQuestions,
  evaluateAnswerIntelligently,
  generateOverallAnalysis
};