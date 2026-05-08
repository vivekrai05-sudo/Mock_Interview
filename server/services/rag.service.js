import vectorDB from "./vectordb.service.js";
import { calculateSemanticSimilarity } from "./embedding.service.js";
import { askAi } from "./groq.service.js";

/**
 * RAG (Retrieval-Augmented Generation) Service
 * 
 * Implements advanced AI features:
 * - Context-aware question recommendation
 * - Answer originality detection using semantic similarity
 * - Enhanced follow-up generation with retrieved context
 * - Intelligent interview flow optimization
 */

/**
 * Extract key skills and topics from resume text
 * @param {string} resumeText - Resume text content
 * @returns {Promise<Array<string>>} - Extracted skills and topics
 */
const extractSkillsFromResume = async (resumeText) => {
  try {
    if (!resumeText || resumeText.trim().length < 50) {
      return [];
    }

    const prompt = [
      {
        role: "system",
        content: `Extract key technical skills, technologies, and topics from this resume.
Return ONLY a JSON array of strings (max 15 items), no explanation.
Example: ["Python", "Machine Learning", "React", "MongoDB", "REST APIs"]`,
      },
      {
        role: "user",
        content: resumeText.slice(0, 2000), // Limit to 2000 chars
      },
    ];

    const response = await askAi(prompt, { temperature: 0.3, max_tokens: 200 });
    const skills = JSON.parse(response.replace(/```json|```/g, "").trim());
    
    return Array.isArray(skills) ? skills : [];
  } catch (error) {
    console.warn("[RAG] Skill extraction failed:", error.message);
    return [];
  }
};

/**
 * Get RAG-enhanced question recommendations based on context
 * Uses vector similarity to find relevant questions from the knowledge base
 * Intelligently selects questions based on resume analysis
 * 
 * @param {object} context - Interview context (role, experience, skills, resume)
 * @param {string} mode - Interview mode (Technical/HR)
 * @param {number} count - Number of recommendations
 * @returns {Promise<Array>} - Array of recommended questions with relevance scores
 */
export const getRAGQuestionRecommendations = async (context, mode, count = 10) => {
  try {
    const { role, experience, skills = [], resumeText = "", projects = [] } = context;

    console.log(`[RAG] Generating ${count} questions for ${role} with ${experience} experience`);

    // Extract skills from resume if provided
    let extractedSkills = skills;
    if (resumeText && resumeText.length > 50) {
      const resumeSkills = await extractSkillsFromResume(resumeText);
      extractedSkills = [...new Set([...skills, ...resumeSkills])];
      console.log(`[RAG] Extracted ${resumeSkills.length} skills from resume`);
    }

    // Build comprehensive search query
    const searchQuery = `${role} ${experience} ${extractedSkills.join(" ")} ${projects.join(" ")}`;

    // Determine collection based on mode
    const collectionName = mode === "Technical" ? "technical_questions" : "hr_questions";

    // Get more candidates than needed for intelligent filtering
    const candidateCount = count * 3;
    const candidates = await vectorDB.hybridSearch(
      collectionName,
      searchQuery,
      candidateCount,
      0.7 // 70% semantic, 30% keyword
    );

    if (candidates.length === 0) {
      console.warn(`[RAG] No questions found in ${collectionName}`);
      return [];
    }

    // Intelligent selection strategy:
    // 1. Always include "Tell me about yourself" for first question
    // 2. Select questions covering different categories
    // 3. Mix difficulty levels
    // 4. Prioritize high relevance scores

    const selectedQuestions = [];
    const usedCategories = new Set();

    // Add standard opening question
    if (count >= 1) {
      selectedQuestions.push({
        question: "Tell me about yourself and your background.",
        relevanceScore: 1.0,
        category: "Introduction",
        difficulty: "easy",
        reasoning: "Standard opening question",
        metadata: { isStandard: true },
      });
    }

    // Select diverse questions from candidates
    for (const candidate of candidates) {
      if (selectedQuestions.length >= count) break;

      const category = candidate.metadata?.category || "General";
      const difficulty = candidate.metadata?.difficulty || "medium";

      // Prefer questions from different categories for diversity
      const categoryCount = Array.from(usedCategories).filter(c => c === category).length;
      
      if (categoryCount < 2) { // Max 2 questions per category
        selectedQuestions.push({
          question: candidate.text,
          relevanceScore: candidate.combinedScore || candidate.score,
          category,
          difficulty,
          reasoning: `${Math.round((candidate.combinedScore || candidate.score) * 100)}% match to profile`,
          metadata: candidate.metadata,
        });
        usedCategories.add(category);
      }
    }

    // If we still need more questions, add remaining high-scoring ones
    if (selectedQuestions.length < count) {
      for (const candidate of candidates) {
        if (selectedQuestions.length >= count) break;
        
        const alreadyAdded = selectedQuestions.some(q => q.question === candidate.text);
        if (!alreadyAdded) {
          selectedQuestions.push({
            question: candidate.text,
            relevanceScore: candidate.combinedScore || candidate.score,
            category: candidate.metadata?.category || "General",
            difficulty: candidate.metadata?.difficulty || "medium",
            reasoning: `${Math.round((candidate.combinedScore || candidate.score) * 100)}% match to profile`,
            metadata: candidate.metadata,
          });
        }
      }
    }

    console.log(`[RAG] Selected ${selectedQuestions.length} questions from ${candidates.length} candidates`);
    console.log(`[RAG] Categories covered:`, Array.from(usedCategories));

    return selectedQuestions;
  } catch (error) {
    console.error("[RAG] Error getting question recommendations:", error.message);
    return [];
  }
};

/**
 * Check answer originality using semantic similarity
 * Detects if answer is too similar to model answers or common responses
 * 
 * @param {string} candidateAnswer - The answer provided by candidate
 * @param {string} question - The interview question
 * @param {string} modelAnswer - The ideal model answer (optional)
 * @returns {Promise<object>} - Originality analysis with score and feedback
 */
export const checkAnswerOriginality = async (candidateAnswer, question, modelAnswer = null) => {
  try {
    if (!candidateAnswer || candidateAnswer.trim().length < 10) {
      return {
        originalityScore: 0,
        isOriginal: false,
        confidence: 1.0,
        feedback: "Answer too short to assess originality.",
        flags: ["insufficient_length"],
      };
    }

    const flags = [];
    let similarityScores = [];

    // Check 1: Compare with model answer if provided
    if (modelAnswer && modelAnswer.trim().length > 0) {
      const modelSimilarity = await calculateSemanticSimilarity(
        candidateAnswer,
        modelAnswer
      );
      similarityScores.push(modelSimilarity);

      if (modelSimilarity > 0.85) {
        flags.push("high_similarity_to_model");
      }
    }

    // Check 2: Search for similar answers in vector database
    const collectionName = "submitted_answers";
    const similarAnswers = await vectorDB.semanticSearch(
      collectionName,
      candidateAnswer,
      3 // Top 3 similar answers
    );

    if (similarAnswers.length > 0) {
      const topSimilarity = similarAnswers[0].score;
      similarityScores.push(topSimilarity);

      if (topSimilarity > 0.90) {
        flags.push("potential_duplicate");
      } else if (topSimilarity > 0.75) {
        flags.push("similar_to_previous");
      }
    }

    // Check 3: Detect generic/template responses using AI
    const genericCheckPrompt = [
      {
        role: "system",
        content: `Analyze if this interview answer is generic, templated, or shows genuine personal insight.
Return ONLY valid JSON:
{
  "isGeneric": boolean,
  "personalityScore": number (0-10, how much personal experience/insight shown),
  "reasoning": "brief explanation"
}`,
      },
      {
        role: "user",
        content: `Question: ${question}\n\nAnswer: ${candidateAnswer}`,
      },
    ];

    let genericAnalysis = { isGeneric: false, personalityScore: 7, reasoning: "" };
    try {
      const aiResponse = await askAi(genericCheckPrompt, { temperature: 0.3, max_tokens: 150 });
      const parsed = JSON.parse(aiResponse.replace(/```json|```/g, "").trim());
      genericAnalysis = parsed;
    } catch (e) {
      console.warn("[RAG] Generic check failed:", e.message);
    }

    if (genericAnalysis.isGeneric) {
      flags.push("generic_response");
    }

    // Calculate final originality score
    const avgSimilarity = similarityScores.length > 0
      ? similarityScores.reduce((a, b) => a + b, 0) / similarityScores.length
      : 0;

    // Originality = (1 - similarity) * personality factor
    const personalityFactor = genericAnalysis.personalityScore / 10;
    const originalityScore = Math.round(
      ((1 - avgSimilarity) * 0.6 + personalityFactor * 0.4) * 100
    );

    const isOriginal = originalityScore >= 60 && !flags.includes("potential_duplicate");

    // Generate feedback
    let feedback = "";
    if (originalityScore >= 80) {
      feedback = "Excellent original response with personal insights.";
    } else if (originalityScore >= 60) {
      feedback = "Good answer, but could include more unique perspectives.";
    } else if (flags.includes("potential_duplicate")) {
      feedback = "This answer appears very similar to previously submitted responses.";
    } else if (flags.includes("generic_response")) {
      feedback = "Answer seems generic. Try adding specific examples from your experience.";
    } else {
      feedback = "Answer lacks originality. Share your unique perspective and experiences.";
    }

    // Store this answer in vector DB for future originality checks
    await vectorDB.addDocument(
      "submitted_answers",
      `ans_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      candidateAnswer,
      { question, timestamp: new Date().toISOString() }
    );

    return {
      originalityScore,
      isOriginal,
      confidence: 0.85, // Confidence in the assessment
      feedback,
      flags,
      details: {
        semanticSimilarity: avgSimilarity,
        personalityScore: genericAnalysis.personalityScore,
        reasoning: genericAnalysis.reasoning,
      },
    };
  } catch (error) {
    console.error("[RAG] Error checking answer originality:", error.message);
    return {
      originalityScore: 50,
      isOriginal: true,
      confidence: 0.3,
      feedback: "Unable to fully assess originality.",
      flags: ["assessment_error"],
    };
  }
};

/**
 * Generate context-aware follow-up questions using RAG
 * Retrieves relevant context and generates intelligent follow-ups
 * 
 * @param {string} question - Original question
 * @param {string} answer - Candidate's answer
 * @param {object} interviewContext - Full interview context
 * @returns {Promise<string>} - Generated follow-up question
 */
export const generateRAGFollowUp = async (question, answer, interviewContext) => {
  try {
    const { role, experience, mode, resumeText = "" } = interviewContext;

    // Retrieve relevant context from vector database
    const contextQuery = `${question} ${answer.slice(0, 200)}`;
    const collectionName = mode === "Technical" ? "technical_questions" : "hr_questions";
    
    const relevantContext = await vectorDB.semanticSearch(
      collectionName,
      contextQuery,
      3 // Get top 3 relevant questions for context
    );

    // Build context-enriched prompt
    const contextText = relevantContext
      .map((ctx) => `- ${ctx.text}`)
      .join("\n");

    const followUpPrompt = [
      {
        role: "system",
        content: `You are an expert interviewer using RAG (Retrieval-Augmented Generation) to ask intelligent follow-up questions.

Context from knowledge base:
${contextText}

Generate ONE smart follow-up question that:
1. Digs deeper into their answer
2. Tests practical understanding
3. References specific details from their response
4. Is relevant to ${role} role with ${experience} experience

Rules:
- 15-25 words maximum
- Direct, conversational tone
- No preamble, just the question
- Make it challenging but fair`,
      },
      {
        role: "user",
        content: `Original Question: ${question}\n\nCandidate's Answer: ${answer}\n\nGenerate a context-aware follow-up question.`,
      },
    ];

    const followUpQuestion = await askAi(followUpPrompt, { temperature: 0.7, max_tokens: 100 });

    console.log("[RAG] Generated context-aware follow-up question");

    return followUpQuestion.trim().replace(/^["']|["']$/g, "");
  } catch (error) {
    console.error("[RAG] Error generating RAG follow-up:", error.message);
    // Fallback to simple follow-up
    return "Can you elaborate on that with a specific example from your experience?";
  }
};

/**
 * Analyze interview performance using RAG-enhanced insights
 * Compares candidate performance against knowledge base patterns
 * 
 * @param {Array} questions - Array of interview questions with answers
 * @param {object} context - Interview context
 * @returns {Promise<object>} - Enhanced performance analysis
 */
export const getRAGPerformanceInsights = async (questions, context) => {
  try {
    const { role, experience, mode } = context;

    // Analyze weak areas
    const weakQuestions = questions.filter((q) => (q.score || 0) < 6);
    
    // Find similar questions from knowledge base for each weak area
    const improvementSuggestions = await Promise.all(
      weakQuestions.slice(0, 3).map(async (q) => {
        const collectionName = mode === "Technical" ? "technical_questions" : "hr_questions";
        const similar = await vectorDB.semanticSearch(collectionName, q.question, 2);

        return {
          question: q.question,
          score: q.score,
          category: similar[0]?.metadata?.category || "General",
          relatedTopics: similar.map((s) => s.metadata?.category).filter(Boolean),
          suggestion: `Focus on ${similar[0]?.metadata?.category || "this topic"} - practice similar questions`,
        };
      })
    );

    // Identify strength patterns
    const strongQuestions = questions.filter((q) => (q.score || 0) >= 8);
    const strengthCategories = new Set();

    for (const q of strongQuestions) {
      const collectionName = mode === "Technical" ? "technical_questions" : "hr_questions";
      const similar = await vectorDB.semanticSearch(collectionName, q.question, 1);
      if (similar[0]?.metadata?.category) {
        strengthCategories.add(similar[0].metadata.category);
      }
    }

    // Generate AI-powered insights using retrieved context
    const insightsPrompt = [
      {
        role: "system",
        content: `You are an AI career coach using RAG-enhanced analysis. Provide actionable insights.

Return ONLY valid JSON:
{
  "keyStrengths": ["strength1", "strength2"],
  "criticalGaps": ["gap1", "gap2"],
  "learningPath": ["step1", "step2", "step3"],
  "industryAlignment": "how well they align with ${role} requirements (1 sentence)"
}`,
      },
      {
        role: "user",
        content: `Role: ${role} | Experience: ${experience}
Strong categories: ${Array.from(strengthCategories).join(", ") || "None identified"}
Weak areas: ${improvementSuggestions.map((s) => s.category).join(", ") || "None"}
Total questions: ${questions.length} | Avg score: ${(questions.reduce((sum, q) => sum + (q.score || 0), 0) / questions.length).toFixed(1)}`,
      },
    ];

    let aiInsights = {
      keyStrengths: ["Problem-solving ability"],
      criticalGaps: ["Technical depth"],
      learningPath: ["Practice more technical questions"],
      industryAlignment: "Moderate alignment with role requirements",
    };

    try {
      const aiResponse = await askAi(insightsPrompt, { temperature: 0.5, max_tokens: 300 });
      aiInsights = JSON.parse(aiResponse.replace(/```json|```/g, "").trim());
    } catch (e) {
      console.warn("[RAG] AI insights generation failed:", e.message);
    }

    return {
      improvementSuggestions,
      strengths: Array.from(strengthCategories),
      insights: aiInsights,
      ragEnhanced: true,
      confidence: 0.88,
    };
  } catch (error) {
    console.error("[RAG] Error getting performance insights:", error.message);
    return {
      improvementSuggestions: [],
      strengths: [],
      insights: {},
      ragEnhanced: false,
      confidence: 0,
    };
  }
};

/**
 * Smart question difficulty adjustment using RAG
 * Analyzes candidate performance and recommends optimal difficulty
 * 
 * @param {Array} previousAnswers - Previous answers with scores
 * @param {string} mode - Interview mode
 * @returns {Promise<string>} - Recommended difficulty level
 */
export const getAdaptiveDifficulty = async (previousAnswers, mode) => {
  try {
    if (!previousAnswers || previousAnswers.length === 0) {
      return "medium"; // Default starting difficulty
    }

    // Calculate performance trend
    const recentScores = previousAnswers.slice(-3).map((a) => a.score || 0);
    const avgRecentScore = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;

    // Adaptive logic
    if (avgRecentScore >= 8) {
      return "hard"; // Candidate is doing well, increase difficulty
    } else if (avgRecentScore >= 5) {
      return "medium"; // Maintain current difficulty
    } else {
      return "easy"; // Candidate struggling, reduce difficulty
    }
  } catch (error) {
    console.error("[RAG] Error calculating adaptive difficulty:", error.message);
    return "medium";
  }
};

/**
 * Generate interview summary with RAG-enhanced insights
 * 
 * @param {object} interviewData - Complete interview data
 * @returns {Promise<object>} - Enhanced summary with AI insights
 */
export const generateRAGSummary = async (interviewData) => {
  try {
    const { questions, role, experience, mode, finalScore } = interviewData;

    // Get performance insights
    const insights = await getRAGPerformanceInsights(questions, { role, experience, mode });

    // Generate executive summary using AI
    const summaryPrompt = [
      {
        role: "system",
        content: `Generate a professional interview summary for a ${role} candidate with ${experience} experience.

Return ONLY valid JSON:
{
  "executiveSummary": "2-3 sentence overview",
  "hireRecommendation": "Strong Hire|Hire|Maybe|No Hire",
  "confidence": number (0-100),
  "keyHighlights": ["highlight1", "highlight2", "highlight3"],
  "redFlags": ["flag1", "flag2"] or []
}`,
      },
      {
        role: "user",
        content: `Final Score: ${finalScore}/10
Mode: ${mode}
Questions answered: ${questions.length}
Strong areas: ${insights.strengths.join(", ") || "None"}
Weak areas: ${insights.improvementSuggestions.map((s) => s.category).join(", ") || "None"}`,
      },
    ];

    let summary = {
      executiveSummary: "Candidate completed the interview.",
      hireRecommendation: "Maybe",
      confidence: 50,
      keyHighlights: [],
      redFlags: [],
    };

    try {
      const aiResponse = await askAi(summaryPrompt, { temperature: 0.4, max_tokens: 300 });
      summary = JSON.parse(aiResponse.replace(/```json|```/g, "").trim());
    } catch (e) {
      console.warn("[RAG] Summary generation failed:", e.message);
    }

    return {
      ...summary,
      ragInsights: insights,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("[RAG] Error generating RAG summary:", error.message);
    return null;
  }
};

export default {
  getRAGQuestionRecommendations,
  checkAnswerOriginality,
  generateRAGFollowUp,
  getRAGPerformanceInsights,
  getAdaptiveDifficulty,
  generateRAGSummary,
};
