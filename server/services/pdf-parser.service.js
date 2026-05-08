import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import fs from "fs/promises";
import path from "path";

/**
 * PDF Parser Service
 * Extracts structured interview questions from PDF files
 * Supports the Interview Questions Database format
 */

/**
 * Parse PDF file and extract text content
 * @param {string} pdfPath - Path to PDF file
 * @returns {Promise<string>} - Extracted text content
 */
export const extractTextFromPDF = async (pdfPath) => {
  try {
    console.log(`[PDF Parser] Reading PDF: ${pdfPath}`);

    // Read PDF file
    const data = await fs.readFile(pdfPath);
    const typedArray = new Uint8Array(data);

    // Load PDF document
    const loadingTask = pdfjsLib.getDocument({
      data: typedArray,
      useSystemFonts: true,
    });

    const pdfDocument = await loadingTask.promise;
    const numPages = pdfDocument.numPages;

    console.log(`[PDF Parser] PDF has ${numPages} pages`);

    let fullText = "";

    // Extract text from each page
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdfDocument.getPage(pageNum);
      const textContent = await page.getTextContent();

      const pageText = textContent.items
        .map((item) => item.str)
        .join(" ");

      fullText += pageText + "\n";
    }

    console.log(`[PDF Parser] Extracted ${fullText.length} characters`);
    return fullText;
  } catch (error) {
    console.error("[PDF Parser] Error extracting text:", error.message);
    throw new Error("Failed to extract text from PDF: " + error.message);
  }
};

/**
 * Parse structured interview questions from PDF text
 * Expected format:
 * Question X
 * ID: Q_XXX | Difficulty: Medium | Tags: tag1, tag2
 * Skills: skill1, skill2
 * Question: Question text here
 * Answer: Answer text here
 * 
 * @param {string} text - Extracted PDF text
 * @returns {Array<object>} - Array of parsed questions
 */
export const parseInterviewQuestions = (text) => {
  try {
    console.log("[PDF Parser] Parsing interview questions...");

    const questions = [];
    
    // Split by "Question" keyword to identify question blocks
    const questionBlocks = text.split(/Question\s+\d+/i).filter(block => block.trim().length > 0);

    for (const block of questionBlocks) {
      try {
        // Extract ID
        const idMatch = block.match(/ID:\s*([^\s|]+)/i);
        const id = idMatch ? idMatch[1].trim() : null;

        if (!id) continue; // Skip if no ID found

        // Extract Difficulty
        const difficultyMatch = block.match(/Difficulty:\s*([^\s|]+)/i);
        const difficulty = difficultyMatch ? difficultyMatch[1].trim().toLowerCase() : "medium";

        // Extract Tags
        const tagsMatch = block.match(/Tags:\s*([^\n]+)/i);
        const tags = tagsMatch
          ? tagsMatch[1].split(",").map(tag => tag.trim())
          : [];

        // Extract Skills
        const skillsMatch = block.match(/Skills:\s*([^\n]+)/i);
        const skills = skillsMatch
          ? skillsMatch[1].split(",").map(skill => skill.trim())
          : [];

        // Extract Question text
        const questionMatch = block.match(/Question:\s*([^\n]+(?:\n(?!Answer:)[^\n]+)*)/i);
        const question = questionMatch ? questionMatch[1].trim() : null;

        if (!question) continue; // Skip if no question text

        // Extract Answer text
        const answerMatch = block.match(/Answer:\s*([^\n]+(?:\n(?!DOMAIN:|CATEGORY:|Question\s+\d+)[^\n]+)*)/i);
        const answer = answerMatch ? answerMatch[1].trim() : "";

        // Extract Domain (look backwards in text)
        const domainMatch = text.substring(0, text.indexOf(id)).match(/DOMAIN:\s*([^\n]+)/gi);
        const domain = domainMatch && domainMatch.length > 0
          ? domainMatch[domainMatch.length - 1].replace(/DOMAIN:\s*/i, "").trim()
          : "General";

        // Extract Category (look backwards in text)
        const categoryMatch = text.substring(0, text.indexOf(id)).match(/CATEGORY:\s*([^\n]+)/gi);
        const category = categoryMatch && categoryMatch.length > 0
          ? categoryMatch[categoryMatch.length - 1].replace(/CATEGORY:\s*/i, "").trim()
          : "General";

        questions.push({
          id,
          question,
          answer,
          difficulty,
          tags,
          skills,
          domain,
          category,
          metadata: {
            domain,
            category,
            difficulty,
            tags,
            skills,
          },
        });
      } catch (error) {
        console.warn("[PDF Parser] Error parsing question block:", error.message);
        continue;
      }
    }

    console.log(`[PDF Parser] Successfully parsed ${questions.length} questions`);
    return questions;
  } catch (error) {
    console.error("[PDF Parser] Error parsing questions:", error.message);
    throw new Error("Failed to parse interview questions: " + error.message);
  }
};

/**
 * Load and parse interview questions from PDF file
 * @param {string} pdfPath - Path to PDF file
 * @returns {Promise<Array<object>>} - Array of parsed questions
 */
export const loadQuestionsFromPDF = async (pdfPath) => {
  try {
    console.log(`[PDF Parser] Loading questions from: ${pdfPath}`);

    // Extract text from PDF
    const text = await extractTextFromPDF(pdfPath);

    // Parse questions
    const questions = parseInterviewQuestions(text);

    console.log(`[PDF Parser] Loaded ${questions.length} questions from PDF`);
    return questions;
  } catch (error) {
    console.error("[PDF Parser] Error loading questions:", error.message);
    throw error;
  }
};

/**
 * Organize questions by domain and category
 * @param {Array<object>} questions - Array of questions
 * @returns {object} - Organized questions by domain and category
 */
export const organizeQuestionsByDomain = (questions) => {
  const organized = {};

  questions.forEach((q) => {
    const domain = q.domain || "General";
    const category = q.category || "General";

    if (!organized[domain]) {
      organized[domain] = {};
    }

    if (!organized[domain][category]) {
      organized[domain][category] = [];
    }

    organized[domain][category].push(q);
  });

  return organized;
};

/**
 * Get statistics about parsed questions
 * @param {Array<object>} questions - Array of questions
 * @returns {object} - Statistics
 */
export const getQuestionStats = (questions) => {
  const stats = {
    total: questions.length,
    byDomain: {},
    byCategory: {},
    byDifficulty: {
      easy: 0,
      medium: 0,
      hard: 0,
    },
  };

  questions.forEach((q) => {
    // Count by domain
    const domain = q.domain || "General";
    stats.byDomain[domain] = (stats.byDomain[domain] || 0) + 1;

    // Count by category
    const category = q.category || "General";
    stats.byCategory[category] = (stats.byCategory[category] || 0) + 1;

    // Count by difficulty
    const difficulty = q.difficulty || "medium";
    if (stats.byDifficulty[difficulty] !== undefined) {
      stats.byDifficulty[difficulty]++;
    }
  });

  return stats;
};

export default {
  extractTextFromPDF,
  parseInterviewQuestions,
  loadQuestionsFromPDF,
  organizeQuestionsByDomain,
  getQuestionStats,
};
