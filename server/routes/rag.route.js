import express from "express";
import isAuth from "../middlewares/isAuth.js";
import {
  getQuestionRecommendations,
  checkOriginality,
  generateEnhancedFollowUp,
  getPerformanceInsights,
  getInterviewSummary,
  getRAGStats,
  reloadQuestions,
  searchQuestions,
  testRAGSystem,
} from "../controllers/rag.controller.js";

const router = express.Router();

/**
 * RAG-Enhanced Interview Routes
 * All routes require authentication
 */

// Get RAG-powered question recommendations
router.post("/recommendations", isAuth, getQuestionRecommendations);

// Check answer originality using semantic similarity
router.post("/check-originality", isAuth, checkOriginality);

// Generate context-aware follow-up question
router.post("/enhanced-followup", isAuth, generateEnhancedFollowUp);

// Get RAG-enhanced performance insights
router.get("/insights/:interviewId", isAuth, getPerformanceInsights);

// Get comprehensive interview summary with AI recommendations
router.get("/summary/:interviewId", isAuth, getInterviewSummary);

// Get RAG system statistics
router.get("/stats", isAuth, getRAGStats);

// Reload questions from PDF (admin/testing)
router.post("/reload-questions", isAuth, reloadQuestions);

// Search questions by skill/topic
router.post("/search-questions", isAuth, searchQuestions);

// Test RAG system (admin/testing)
router.get("/test-system", isAuth, testRAGSystem);

export default router;
