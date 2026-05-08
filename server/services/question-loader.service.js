import vectorDB from "./vectordb.service.js";
import { loadQuestionsFromPDF, getQuestionStats, organizeQuestionsByDomain } from "./pdf-parser.service.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Question Loader Service
 * Loads interview questions from PDF into Vector Database
 * Enables RAG-powered question recommendations
 */

/**
 * Load questions from PDF and populate vector database
 * @param {string} pdfPath - Path to PDF file (optional, uses default if not provided)
 * @returns {Promise<object>} - Loading results with statistics
 */
export const loadQuestionsIntoVectorDB = async (pdfPath = null) => {
  try {
    // Default PDF path
    if (!pdfPath) {
      pdfPath = path.join(__dirname, "../../Interview_Questions_Database_Compact.pdf");
    }

    console.log(`[Question Loader] Loading questions from: ${pdfPath}`);

    // Load and parse questions from PDF
    const questions = await loadQuestionsFromPDF(pdfPath);

    if (questions.length === 0) {
      throw new Error("No questions found in PDF");
    }

    // Get statistics
    const stats = getQuestionStats(questions);
    console.log(`[Question Loader] Loaded ${stats.total} questions`);
    console.log(`[Question Loader] Domains:`, Object.keys(stats.byDomain));
    console.log(`[Question Loader] Difficulty distribution:`, stats.byDifficulty);

    // Organize by domain
    const organized = organizeQuestionsByDomain(questions);

    // Clear existing collections
    console.log("[Question Loader] Clearing existing question collections...");
    vectorDB.clearCollection("technical_questions");
    vectorDB.clearCollection("hr_questions");
    vectorDB.clearCollection("all_questions");

    // Categorize questions into technical and HR
    const technicalDomains = [
      "Computer Science",
      "Data Science",
      "Python",
      "Data Analytics",
      "Web Development",
      "Machine Learning",
      "Database",
      "Programming",
    ];

    const technicalQuestions = [];
    const hrQuestions = [];
    const allQuestions = [];

    questions.forEach((q) => {
      const isTechnical = technicalDomains.some((domain) =>
        q.domain.toLowerCase().includes(domain.toLowerCase())
      );

      const questionDoc = {
        id: q.id,
        text: q.question,
        metadata: {
          ...q.metadata,
          answer: q.answer,
          questionId: q.id,
        },
      };

      allQuestions.push(questionDoc);

      if (isTechnical) {
        technicalQuestions.push(questionDoc);
      } else {
        hrQuestions.push(questionDoc);
      }
    });

    // Add to vector database
    console.log("[Question Loader] Adding questions to vector database...");

    const technicalCount = await vectorDB.addDocuments(
      "technical_questions",
      technicalQuestions
    );

    const hrCount = await vectorDB.addDocuments(
      "hr_questions",
      hrQuestions.length > 0 ? hrQuestions : technicalQuestions.slice(0, 10) // Fallback
    );

    const allCount = await vectorDB.addDocuments(
      "all_questions",
      allQuestions
    );

    console.log(`[Question Loader] ✅ Added ${technicalCount} technical questions`);
    console.log(`[Question Loader] ✅ Added ${hrCount} HR questions`);
    console.log(`[Question Loader] ✅ Added ${allCount} total questions`);

    return {
      success: true,
      stats: {
        total: questions.length,
        technical: technicalCount,
        hr: hrCount,
        domains: stats.byDomain,
        categories: stats.byCategory,
        difficulty: stats.byDifficulty,
      },
      organized,
      message: "Questions loaded successfully into vector database",
    };
  } catch (error) {
    console.error("[Question Loader] Error loading questions:", error.message);
    throw error;
  }
};

/**
 * Get a random sample of questions for testing
 * @param {number} count - Number of questions to sample
 * @param {string} domain - Optional domain filter
 * @returns {Promise<Array>} - Sample questions
 */
export const getSampleQuestions = async (count = 5, domain = null) => {
  try {
    const collectionName = domain === "technical" ? "technical_questions" : "all_questions";
    
    // Get all questions from collection
    const collection = vectorDB.getCollection(collectionName);
    const allQuestions = Array.from(collection.values());

    if (allQuestions.length === 0) {
      return [];
    }

    // Shuffle and take sample
    const shuffled = allQuestions.sort(() => 0.5 - Math.random());
    const sample = shuffled.slice(0, Math.min(count, allQuestions.length));

    return sample.map((q) => ({
      id: q.id,
      question: q.text,
      metadata: q.metadata,
    }));
  } catch (error) {
    console.error("[Question Loader] Error getting sample questions:", error.message);
    return [];
  }
};

/**
 * Search questions by skill/topic
 * @param {string} skill - Skill or topic to search for
 * @param {number} count - Number of results
 * @returns {Promise<Array>} - Matching questions
 */
export const searchQuestionsBySkill = async (skill, count = 10) => {
  try {
    const results = await vectorDB.hybridSearch(
      "all_questions",
      skill,
      count,
      0.7 // 70% semantic, 30% keyword
    );

    return results.map((r) => ({
      id: r.id,
      question: r.text,
      relevance: r.combinedScore || r.score,
      metadata: r.metadata,
    }));
  } catch (error) {
    console.error("[Question Loader] Error searching questions:", error.message);
    return [];
  }
};

/**
 * Get questions by domain and category
 * @param {string} domain - Domain name
 * @param {string} category - Category name (optional)
 * @returns {Promise<Array>} - Matching questions
 */
export const getQuestionsByDomainCategory = async (domain, category = null) => {
  try {
    const collection = vectorDB.getCollection("all_questions");
    const questions = [];

    for (const [id, doc] of collection.entries()) {
      const matchesDomain = doc.metadata.domain?.toLowerCase() === domain.toLowerCase();
      const matchesCategory = !category || doc.metadata.category?.toLowerCase() === category.toLowerCase();

      if (matchesDomain && matchesCategory) {
        questions.push({
          id: doc.id,
          question: doc.text,
          metadata: doc.metadata,
        });
      }
    }

    return questions;
  } catch (error) {
    console.error("[Question Loader] Error getting questions by domain/category:", error.message);
    return [];
  }
};

/**
 * Get vector database statistics
 * @returns {object} - Statistics about loaded questions
 */
export const getVectorDBStats = () => {
  try {
    const technicalStats = vectorDB.getStats("technical_questions");
    const hrStats = vectorDB.getStats("hr_questions");
    const allStats = vectorDB.getStats("all_questions");

    return {
      technical: technicalStats.documentCount,
      hr: hrStats.documentCount,
      total: allStats.documentCount,
      collections: technicalStats.totalCollections,
    };
  } catch (error) {
    console.error("[Question Loader] Error getting stats:", error.message);
    return {
      technical: 0,
      hr: 0,
      total: 0,
      collections: 0,
    };
  }
};

export default {
  loadQuestionsIntoVectorDB,
  getSampleQuestions,
  searchQuestionsBySkill,
  getQuestionsByDomainCategory,
  getVectorDBStats,
};
