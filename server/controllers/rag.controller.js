import {
  getRAGQuestionRecommendations,
  checkAnswerOriginality,
  generateRAGFollowUp,
  getRAGPerformanceInsights,
  generateRAGSummary,
} from "../services/rag.service.js";
import { loadQuestionsIntoVectorDB, searchQuestionsBySkill, getVectorDBStats } from "../services/question-loader.service.js";
import Interview from "../models/interview.model.js";
import User from "../models/user.model.js";

/**
 * Get RAG-powered question recommendations
 * Uses vector similarity to suggest relevant questions based on candidate profile
 */
export const getQuestionRecommendations = async (req, res) => {
  try {
    const { role, experience, skills, resumeText, mode } = req.body;

    if (!role || !experience || !mode) {
      return res.status(400).json({
        message: "Role, experience, and mode are required.",
      });
    }

    const context = {
      role: role.trim(),
      experience: experience.trim(),
      skills: Array.isArray(skills) ? skills : [],
      resumeText: resumeText || "",
    };

    const recommendations = await getRAGQuestionRecommendations(
      context,
      mode,
      10 // Get 10 recommendations
    );

    return res.json({
      success: true,
      recommendations,
      ragEnabled: true,
      message: "RAG-powered recommendations generated using semantic search",
    });
  } catch (error) {
    console.error("[getQuestionRecommendations]", error.message);
    return res.status(500).json({
      message: "Failed to generate recommendations.",
    });
  }
};

/**
 * Check answer originality using semantic similarity
 * Detects plagiarism and generic responses
 */
export const checkOriginality = async (req, res) => {
  try {
    const { interviewId, questionIndex, answer } = req.body;

    if (!interviewId || questionIndex === undefined || !answer) {
      return res.status(400).json({
        message: "interviewId, questionIndex, and answer are required.",
      });
    }

    const interview = await Interview.findById(interviewId);
    if (!interview) {
      return res.status(404).json({ message: "Interview not found." });
    }

    // Authorization check
    if (interview.userId.toString() !== req.userId) {
      return res.status(403).json({ message: "Access denied." });
    }

    const question = interview.questions[questionIndex];
    if (!question) {
      return res.status(400).json({ message: "Invalid question index." });
    }

    // Check originality
    const originalityResult = await checkAnswerOriginality(
      answer,
      question.question,
      question.modelAnswer
    );

    return res.json({
      success: true,
      ...originalityResult,
      ragEnabled: true,
    });
  } catch (error) {
    console.error("[checkOriginality]", error.message);
    return res.status(500).json({
      message: "Failed to check answer originality.",
    });
  }
};

/**
 * Generate RAG-enhanced follow-up question
 * Uses context retrieval for more intelligent follow-ups
 */
export const generateEnhancedFollowUp = async (req, res) => {
  try {
    const { interviewId, questionIndex, answer } = req.body;

    if (!interviewId || questionIndex === undefined || !answer) {
      return res.status(400).json({
        message: "interviewId, questionIndex, and answer are required.",
      });
    }

    const interview = await Interview.findById(interviewId);
    if (!interview) {
      return res.status(404).json({ message: "Interview not found." });
    }

    // Authorization check
    if (interview.userId.toString() !== req.userId) {
      return res.status(403).json({ message: "Access denied." });
    }

    const question = interview.questions[questionIndex];
    if (!question) {
      return res.status(400).json({ message: "Invalid question index." });
    }

    // Generate RAG-enhanced follow-up
    const followUpQuestion = await generateRAGFollowUp(
      question.question,
      answer,
      {
        role: interview.role,
        experience: interview.experience,
        mode: interview.mode,
        resumeText: interview.resumeText,
      }
    );

    return res.json({
      success: true,
      followUpQuestion,
      ragEnabled: true,
      message: "Context-aware follow-up generated using RAG",
    });
  } catch (error) {
    console.error("[generateEnhancedFollowUp]", error.message);
    return res.status(500).json({
      message: "Failed to generate enhanced follow-up.",
    });
  }
};

/**
 * Get RAG-enhanced performance insights
 * Analyzes performance against knowledge base patterns
 */
export const getPerformanceInsights = async (req, res) => {
  try {
    const { interviewId } = req.params;

    if (!interviewId) {
      return res.status(400).json({ message: "interviewId is required." });
    }

    const interview = await Interview.findById(interviewId);
    if (!interview) {
      return res.status(404).json({ message: "Interview not found." });
    }

    // Authorization check
    if (interview.userId.toString() !== req.userId) {
      return res.status(403).json({ message: "Access denied." });
    }

    // Get RAG-enhanced insights
    const insights = await getRAGPerformanceInsights(interview.questions, {
      role: interview.role,
      experience: interview.experience,
      mode: interview.mode,
    });

    return res.json({
      success: true,
      insights,
      ragEnabled: true,
      message: "Performance insights generated using RAG analysis",
    });
  } catch (error) {
    console.error("[getPerformanceInsights]", error.message);
    return res.status(500).json({
      message: "Failed to generate performance insights.",
    });
  }
};

/**
 * Generate comprehensive RAG-enhanced interview summary
 * Includes AI-powered hiring recommendations
 */
export const getInterviewSummary = async (req, res) => {
  try {
    const { interviewId } = req.params;

    if (!interviewId) {
      return res.status(400).json({ message: "interviewId is required." });
    }

    const interview = await Interview.findById(interviewId);
    if (!interview) {
      return res.status(404).json({ message: "Interview not found." });
    }

    // Authorization check
    if (interview.userId.toString() !== req.userId) {
      return res.status(403).json({ message: "Access denied." });
    }

    // Generate RAG summary
    const summary = await generateRAGSummary({
      questions: interview.questions,
      role: interview.role,
      experience: interview.experience,
      mode: interview.mode,
      finalScore: interview.finalScore,
    });

    return res.json({
      success: true,
      summary,
      ragEnabled: true,
      message: "AI-powered interview summary with hiring recommendations",
    });
  } catch (error) {
    console.error("[getInterviewSummary]", error.message);
    return res.status(500).json({
      message: "Failed to generate interview summary.",
    });
  }
};

/**
 * Get vector database statistics
 * Shows RAG system health and metrics
 */
export const getRAGStats = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    // Import vectorDB to get stats
    const vectorDB = (await import("../services/vectordb.service.js")).default;

    const technicalStats = vectorDB.getStats("technical_questions");
    const hrStats = vectorDB.getStats("hr_questions");
    const answersStats = vectorDB.getStats("submitted_answers");

    return res.json({
      success: true,
      stats: {
        technicalQuestions: technicalStats.documentCount,
        hrQuestions: hrStats.documentCount,
        submittedAnswers: answersStats.documentCount,
        totalCollections: technicalStats.totalCollections,
      },
      features: {
        semanticSearch: true,
        hybridSearch: true,
        originalityDetection: true,
        contextAwareFollowUps: true,
        performanceInsights: true,
      },
      message: "RAG system operational with vector embeddings",
    });
  } catch (error) {
    console.error("[getRAGStats]", error.message);
    return res.status(500).json({
      message: "Failed to fetch RAG statistics.",
    });
  }
};

/**
 * Reload questions from PDF into vector database
 * Useful for updating question bank or testing
 */
export const reloadQuestions = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    console.log("[reloadQuestions] Reloading questions from PDF...");

    const result = await loadQuestionsIntoVectorDB();

    return res.json({
      success: true,
      message: "Questions reloaded successfully",
      stats: result.stats,
      ragEnabled: true,
    });
  } catch (error) {
    console.error("[reloadQuestions]", error.message);
    return res.status(500).json({
      message: "Failed to reload questions: " + error.message,
    });
  }
};

/**
 * Search questions by skill or topic
 * Returns relevant questions from vector database
 */
export const searchQuestions = async (req, res) => {
  try {
    const { skill, count = 10 } = req.body;

    if (!skill) {
      return res.status(400).json({ message: "Skill parameter is required." });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const results = await searchQuestionsBySkill(skill, count);

    return res.json({
      success: true,
      skill,
      count: results.length,
      questions: results,
      ragEnabled: true,
    });
  } catch (error) {
    console.error("[searchQuestions]", error.message);
    return res.status(500).json({
      message: "Failed to search questions.",
    });
  }
};

/**
 * Test RAG system functionality
 * Returns comprehensive test results
 */
export const testRAGSystem = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    // Get vector DB stats
    const stats = getVectorDBStats();

    // Test search with sample skills
    const testSkills = ["Python", "React", "Machine Learning"];
    const searchResults = {};

    for (const skill of testSkills) {
      const results = await searchQuestionsBySkill(skill, 3);
      searchResults[skill] = {
        count: results.length,
        topQuestion: results[0]?.question || "No results",
        relevance: results[0]?.relevance || 0,
      };
    }

    // Test recommendations with sample context
    const testContext = {
      role: "Data Scientist",
      experience: "2 years",
      skills: ["Python", "Machine Learning", "TensorFlow"],
      resumeText: "Data Scientist with experience in ML and Python",
    };

    const recommendations = await getRAGQuestionRecommendations(testContext, "Technical", 5);

    return res.json({
      success: true,
      message: "RAG system test completed",
      results: {
        vectorDB: {
          status: "operational",
          stats,
        },
        searchTest: {
          status: "passed",
          results: searchResults,
        },
        recommendationTest: {
          status: "passed",
          count: recommendations.length,
          sampleQuestions: recommendations.slice(0, 3).map(q => ({
            question: q.question.slice(0, 100),
            relevance: q.relevanceScore,
            category: q.category,
          })),
        },
      },
      ragEnabled: true,
    });
  } catch (error) {
    console.error("[testRAGSystem]", error.message);
    return res.status(500).json({
      message: "RAG system test failed: " + error.message,
    });
  }
};
