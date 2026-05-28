const Groq = require("groq-sdk");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

const MODEL = "llama-3.3-70b-versatile";

// Extract ALL skills and information from resume
async function analyzeResumeWithGroq(resumeText) {
    try {
        console.log("🤖 Analyzing resume with Groq...");
        
        const completion = await groq.chat.completions.create({
            model: MODEL,
            messages: [
                {
                    role: "system",
                    content: `You are an expert resume analyzer. Extract ALL information from resumes accurately.
Return ONLY valid JSON. No explanations, no markdown.`
                },
                {
                    role: "user",
                    content: `
Extract EVERYTHING from this resume.

Resume Text:
${resumeText.substring(0, 8000)}

Return ONLY valid JSON with this structure:
{
  "technicalSkills": [],
  "softSkills": [],
  "projects": [
    {
      "name": "project name",
      "technologies": ["tech1", "tech2"],
      "description": "brief description"
    }
  ],
  "workExperience": [
    {
      "title": "job title",
      "company": "company name",
      "duration": "time period",
      "responsibilities": ["responsibility1"]
    }
  ],
  "education": {
    "degree": "degree name",
    "field": "field of study",
    "university": "university name"
  },
  "keyStrengths": [],
  "summary": ""
}

Be thorough. Extract EVERY skill, project, and experience.`
                }
            ],
            temperature: 0.3,
            max_tokens: 2000,
        });

        const responseText = completion.choices[0].message.content;
        const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const analysis = JSON.parse(cleaned);
        
        // Enhance analysis with job search links (dynamic based on extracted data)
        analysis.jobLinks = generateJobSearchLinks(analysis);
        
        return analysis;
        
    } catch (error) {
        console.error("Resume analysis error:", error.message);
        // No static fallback - return minimal structure with empty skills
        const basicAnalysis = {
            technicalSkills: [],
            softSkills: [],
            projects: [],
            workExperience: [],
            education: {},
            keyStrengths: [],
            summary: "Resume uploaded but analysis failed. Please try again."
        };
        basicAnalysis.jobLinks = generateJobSearchLinks(basicAnalysis);
        return basicAnalysis;
    }
}

// No static skill database - everything is dynamic from Groq or empty
// Fallback extraction removed to ensure no static keywords

// Generate job search links based on resume analysis (fully dynamic)
function generateJobSearchLinks(analysis) {
    const links = {
        linkedin: [],
        internshala: []
    };
    
    // Extract dynamic data from analysis
    const topSkills = (analysis.technicalSkills || []).slice(0, 5);
    const jobTitles = (analysis.workExperience || [])
        .map(exp => exp.title)
        .filter(t => t && t.length > 0);
    const primaryRole = jobTitles[0] || '';
    const isFresher = (analysis.workExperience || []).length === 0;
    
    // Helper to build LinkedIn search URL (no static keywords)
    const buildLinkedInURL = (keywords, location = "India", experienceLevel = "") => {
        let url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(keywords)}&location=${encodeURIComponent(location)}`;
        if (experienceLevel) {
            url += `&f_E=${encodeURIComponent(experienceLevel)}`;
        }
        return url;
    };
    
    // Helper to build Internshala URL
    const buildInternshalaURL = (keywords, type = "jobs") => {
        const base = type === "internship" ? "https://internshala.com/internships" : "https://internshala.com/jobs";
        let url = `${base}/${encodeURIComponent(keywords.replace(/ /g, '-'))}/`;
        if (type === "fresher") {
            url += "?experience=fresher";
        }
        return url;
    };
    
    // Generate links only if there are skills or a job title
    if (topSkills.length > 0 || primaryRole) {
        // Combined keywords from skills and role
        let combinedKeywords = topSkills.join(" ");
        if (primaryRole) {
            combinedKeywords = `${primaryRole} ${combinedKeywords}`;
        }
        if (combinedKeywords.trim()) {
            links.linkedin.push({
                title: `${primaryRole || topSkills[0] || "Job"} Opportunities`,
                url: buildLinkedInURL(combinedKeywords, "India"),
                description: `Jobs matching ${combinedKeywords}`
            });
            
            if (isFresher) {
                links.internshala.push({
                    title: "Fresher Jobs",
                    url: buildInternshalaURL(combinedKeywords, "fresher"),
                    description: `Entry-level roles for ${combinedKeywords}`
                });
                links.internshala.push({
                    title: "Internships",
                    url: buildInternshalaURL(combinedKeywords, "internship"),
                    description: `Internships in ${combinedKeywords}`
                });
            } else {
                links.internshala.push({
                    title: `${primaryRole || "Professional"} Jobs`,
                    url: buildInternshalaURL(combinedKeywords),
                    description: `Jobs requiring ${combinedKeywords}`
                });
            }
        }
        
        // Individual skill links (dynamic)
        topSkills.slice(0, 3).forEach(skill => {
            links.linkedin.push({
                title: `${skill} Specialist Jobs`,
                url: buildLinkedInURL(`${skill} developer`, "India", "2,3"),
                description: `Jobs focusing on ${skill}`
            });
            if (isFresher) {
                links.internshala.push({
                    title: `${skill} Internships`,
                    url: buildInternshalaURL(`${skill} internship`, "internship"),
                    description: `Internships requiring ${skill}`
                });
            }
        });
        
        // Experience-level filtered link (if work experience exists)
        if (!isFresher && primaryRole && analysis.workExperience[0].duration) {
            const expText = analysis.workExperience[0].duration.toLowerCase();
            let levelParam = "";
            if (expText.includes("year")) {
                const years = parseInt(expText) || 0;
                if (years <= 1) levelParam = "2";
                else if (years <= 3) levelParam = "3";
                else if (years <= 6) levelParam = "4";
                else levelParam = "5";
            } else {
                levelParam = "3";
            }
            links.linkedin.push({
                title: `${primaryRole} (Relevant Experience)`,
                url: buildLinkedInURL(primaryRole, "India", levelParam),
                description: `Jobs matching your experience level`
            });
        }
    } else {
        // No skills or job titles extracted – provide generic search links
        // but still dynamic in the sense that they use the raw resume text? 
        // We can't, so we return empty array or a message. To avoid static, we return empty.
        console.warn("No skills or job titles extracted; job links will be empty.");
    }
    
    // Remove duplicate URLs
    const seenLinkedIn = new Set();
    links.linkedin = links.linkedin.filter(link => {
        if (seenLinkedIn.has(link.url)) return false;
        seenLinkedIn.add(link.url);
        return true;
    });
    
    const seenInternshala = new Set();
    links.internshala = links.internshala.filter(link => {
        if (seenInternshala.has(link.url)) return false;
        seenInternshala.add(link.url);
        return true;
    });
    
    return links;
}

// Generate UNIQUE questions based on resume content (unchanged, already dynamic)
async function generateQuestionsWithGroq(resumeAnalysis, resumeText) {
    try {
        console.log("🎯 Generating UNIQUE questions for this specific resume...");
        
        const skills = resumeAnalysis.technicalSkills || [];
        const projects = resumeAnalysis.projects || [];
        const workExp = resumeAnalysis.workExperience || [];
        
        const uniqueId = Buffer.from(resumeText.substring(0, 200)).toString('base64').substring(0, 20);
        
        const completion = await groq.chat.completions.create({
            model: MODEL,
            messages: [
                {
                    role: "system",
                    content: `You are an expert interviewer. Generate 6 UNIQUE interview questions based ONLY on this specific candidate's resume.
                    Each question MUST reference something SPECIFIC from their resume (a skill, project, or experience).
                    Do NOT use generic questions that could apply to anyone.
                    Return ONLY valid JSON array.`
                },
                {
                    role: "user",
                    content: `
Generate 6 UNIQUE interview questions for THIS SPECIFIC CANDIDATE ONLY.

RESUME ID: ${uniqueId}

=== SPECIFIC SKILLS FROM THIS RESUME ===
${skills.join(', ')}

=== SPECIFIC PROJECTS FROM THIS RESUME ===
${projects.map(p => `- ${p.name}: ${p.description} (Tech: ${p.technologies?.join(', ')})`).join('\n')}

=== SPECIFIC WORK EXPERIENCE ===
${workExp.map(w => `- ${w.title} at ${w.company}: ${w.responsibilities?.join(', ')}`).join('\n')}

=== FULL RESUME TEXT ===
${resumeText.substring(0, 1500)}

CRITICAL RULES:
1. Reference SPECIFIC project names from their resume (like "${projects[0]?.name || 'their project'}")
2. Ask about SPECIFIC skills they listed (like "${skills[0] || 'their main skill'}")
3. Ask about SPECIFIC job responsibilities
4. Each question must be DIFFERENT from the others
5. Do NOT use generic templates

Return JSON array:
[
  {
    "id": 1,
    "category": "Technical",
    "topic": "${skills[0] || 'Skills'}",
    "question": "SPECIFIC question about their experience with ${skills[0] || 'their skill'} in relation to ${projects[0]?.name || 'their project'}",
    "expectedKeywords": ["keyword1", "keyword2"],
    "howToApproach": "Step-by-step guidance for this specific question",
    "keyPointsToCover": ["Point 1", "Point 2", "Point 3"],
    "sampleIdealAnswer": "Sample answer referencing their specific resume content"
  }
]`
                }
            ],
            temperature: 0.8,
            max_tokens: 4000,
        });

        const responseText = completion.choices[0].message.content;
        const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        let questions = JSON.parse(cleaned);
        
        questions = questions.map((q, index) => ({
            id: q.id || index + 1,
            category: q.category || "Technical",
            topic: q.topic || (skills[index % skills.length] || "Experience"),
            question: q.question,
            expectedKeywords: q.expectedKeywords || [],
            howToApproach: q.howToApproach || `Think about your specific experience with ${q.topic} from your resume.`,
            keyPointsToCover: q.keyPointsToCover || ["Specific example from resume", "Your role", "Outcome"],
            sampleIdealAnswer: q.sampleIdealAnswer || `Based on your resume, a strong answer would reference your work on ${projects[0]?.name || 'your project'}.`
        }));
        
        console.log(`✅ Generated ${questions.length} UNIQUE questions for this resume`);
        console.log(`📝 Sample question: ${questions[0]?.question.substring(0, 80)}...`);
        
        return questions;
        
    } catch (error) {
        console.error("Question generation error:", error.message);
        return getResumeSpecificQuestions(resumeAnalysis, resumeText);
    }
}

// Resume-specific fallback questions (still dynamic, uses extracted data)
function getResumeSpecificQuestions(resumeAnalysis, resumeText) {
    const skills = resumeAnalysis.technicalSkills || [];
    const projects = resumeAnalysis.projects || [];
    const workExp = resumeAnalysis.workExperience || [];
    
    const questions = [];
    
    if (skills.length > 0 && projects.length > 0) {
        questions.push({
            id: 1,
            category: "Technical",
            topic: skills[0],
            question: `In your resume, you mentioned working on "${projects[0].name}". Can you explain how you used ${skills[0]} in this project?`,
            expectedKeywords: [skills[0].toLowerCase(), projects[0].name?.toLowerCase()],
            howToApproach: `Describe your specific role in ${projects[0].name} and how you applied ${skills[0]}.`,
            keyPointsToCover: ["Project goal", "Your specific contribution", "How you used the skill", "Result"],
            sampleIdealAnswer: `In ${projects[0].name}, I used ${skills[0]} to [specific task]. My role was [role]. The result was [outcome].`
        });
    }
    
    if (skills.length > 1) {
        questions.push({
            id: 2,
            category: "Technical",
            topic: skills[1],
            question: `Your resume shows experience with ${skills[1]}. Can you share a specific challenge you solved using ${skills[1]}?`,
            expectedKeywords: [skills[1].toLowerCase(), "challenge", "solution"],
            howToApproach: `Think of a specific problem you solved using ${skills[1]}. Explain your approach.`,
            keyPointsToCover: ["The problem", "Why it was challenging", "Your solution", "Technical details", "Result"],
            sampleIdealAnswer: `I encountered [problem] while working on [project]. Using ${skills[1]}, I [solution], which resulted in [outcome].`
        });
    }
    
    if (workExp.length > 0) {
        questions.push({
            id: 3,
            category: "Experience",
            topic: workExp[0].title,
            question: `At ${workExp[0].company}, what was your most significant contribution as a ${workExp[0].title}?`,
            expectedKeywords: [workExp[0].company?.toLowerCase(), "contribution", "impact"],
            howToApproach: `Choose one specific achievement from your time at ${workExp[0].company}. Quantify the impact.`,
            keyPointsToCover: ["Specific achievement", "Your actions", "Challenges", "Measurable results"],
            sampleIdealAnswer: `At ${workExp[0].company}, I [specific achievement] which led to [quantifiable outcome].`
        });
    }
    
    if (projects.length > 0) {
        questions.push({
            id: 4,
            category: "Project",
            topic: "Technical Decision",
            question: `For your project "${projects[0].name}", what technical decisions did you make and why?`,
            expectedKeywords: ["decision", "technology", "choice", "why"],
            howToApproach: `Explain the trade-offs and reasoning behind your technical choices.`,
            keyPointsToCover: ["The requirement", "Options considered", "Why you chose specific tech", "Trade-offs", "Outcome"],
            sampleIdealAnswer: `For ${projects[0].name}, we needed [requirement]. I chose ${projects[0].technologies?.[0] || 'a specific technology'} because [reason]. This choice allowed us to [benefit].`
        });
    }
    
    questions.push({
        id: 5,
        category: "Behavioral",
        topic: "Learning",
        question: `How do you stay current with ${skills.slice(0, 3).join(', ')} and other technologies in your field?`,
        expectedKeywords: ["learn", "update", "practice", "resources"],
        howToApproach: `Share specific resources and a recent example of learning something new.`,
        keyPointsToCover: ["Learning methods", "Specific resources", "Recent example", "Application"],
        sampleIdealAnswer: `I follow [specific resources]. Recently, I learned [new concept] and applied it to [project from resume].`
    });
    
    questions.push({
        id: 6,
        category: "Career",
        topic: "Goals",
        question: `Based on your experience with ${skills.slice(0, 2).join(' and ')}, what kind of role are you looking for next?`,
        expectedKeywords: ["role", "goal", "future", "interest"],
        howToApproach: `Connect your skills to your desired role. Show enthusiasm and clarity.`,
        keyPointsToCover: ["Target role", "Why it interests you", "How your skills fit", "Long-term goals"],
        sampleIdealAnswer: `With my background in ${skills[0]}, I'm looking for a role where I can [specific contribution].`
    });
    
    return questions.filter(q => q.question);
}

// Evaluate answer with Groq (unchanged)
async function evaluateAnswerWithGroq(questionObj, answer, resumeContext) {
    try {
        console.log("📝 Evaluating answer with Groq...");
        
        const completion = await groq.chat.completions.create({
            model: MODEL,
            messages: [
                {
                    role: "system",
                    content: "You are an expert interviewer. Evaluate answers honestly and provide constructive guidance. Return ONLY valid JSON."
                },
                {
                    role: "user",
                    content: `
Evaluate this answer.

QUESTION: ${questionObj.question}
EXPECTED KEYWORDS: ${JSON.stringify(questionObj.expectedKeywords || [])}

CANDIDATE'S ANSWER: "${answer}"

Return JSON:
{
  "score": number (0-10),
  "feedback": "specific feedback on what was good and what needs improvement",
  "strengths": ["what they did well"],
  "improvements": ["specific areas to improve"],
  "whatWasMissing": ["key points they missed"],
  "howToImprove": "step-by-step guidance on improving this specific answer",
  "improvedAnswerExample": "example of how they could restructure their answer"
}`
                }
            ],
            temperature: 0.3,
            max_tokens: 1000,
        });

        const responseText = completion.choices[0].message.content;
        const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        return JSON.parse(cleaned);
        
    } catch (error) {
        console.error("Evaluation error:", error.message);
        return {
            score: 5,
            feedback: "Good attempt. Add more specific examples from your resume.",
            strengths: ["Attempted to answer"],
            improvements: ["Add more details", "Use specific examples"],
            whatWasMissing: ["Specific examples", "Measurable outcomes"],
            howToImprove: "Reference specific projects or experiences from your resume.",
            improvedAnswerExample: "In my project [Project Name], I faced [challenge] and solved it by [solution], resulting in [outcome]."
        };
    }
}

// Generate overall analysis (unchanged)
async function generateOverallAnalysisWithGroq(interviewData, resumeAnalysis) {
    try {
        console.log("📊 Generating overall analysis...");
        
        const completion = await groq.chat.completions.create({
            model: MODEL,
            messages: [
                {
                    role: "system",
                    content: "You are an expert interview analyst. Return ONLY valid JSON."
                },
                {
                    role: "user",
                    content: `
Based on this performance (average score: ${interviewData.averageScore}/10), provide analysis.

Return JSON:
{
  "overallScore": ${interviewData.averageScore},
  "strengths": ["Strength 1", "Strength 2", "Strength 3"],
  "weaknesses": ["Area 1", "Area 2", "Area 3"],
  "detailedFeedback": "Paragraph of feedback",
  "readiness": "${interviewData.averageScore >= 7 ? "High" : interviewData.averageScore >= 5 ? "Medium" : "Low"}",
  "recommendedFocus": ["Topic 1", "Topic 2", "Topic 3"],
  "actionPlan": "Specific steps to improve"
}`
                }
            ],
            temperature: 0.3,
            max_tokens: 800,
        });

        const responseText = completion.choices[0].message.content;
        const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        return JSON.parse(cleaned);
        
    } catch (error) {
        console.error("Analysis error:", error.message);
        const avgScore = interviewData.averageScore || 6;
        return {
            overallScore: avgScore,
            strengths: ["Attempted all questions"],
            weaknesses: ["Need more specific examples"],
            detailedFeedback: `You scored ${avgScore}/10. Focus on providing detailed answers with examples from your resume.`,
            readiness: avgScore >= 7 ? "High" : avgScore >= 5 ? "Medium" : "Low",
            recommendedFocus: ["Technical depth", "Project explanations", "STAR method"],
            actionPlan: "Practice answering with specific examples from your resume projects."
        };
    }
}

module.exports = {
    analyzeResumeWithGroq,
    generateQuestionsWithGroq,
    evaluateAnswerWithGroq,
    generateOverallAnalysisWithGroq
};