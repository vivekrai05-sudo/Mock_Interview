import { loadQuestionsIntoVectorDB, getVectorDBStats } from "../services/question-loader.service.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Initialize Vector Database with Interview Questions from PDF
 * Run this script to load questions: node scripts/init-questions.js
 */

async function initializeQuestions() {
  try {
    console.log("=".repeat(60));
    console.log("🚀 INITIALIZING INTERVIEW QUESTIONS DATABASE");
    console.log("=".repeat(60));

    // PDF path
    const pdfPath = path.join(__dirname, "../../Interview_Questions_Database_Compact.pdf");
    console.log(`\n📄 PDF Path: ${pdfPath}\n`);

    // Load questions
    console.log("⏳ Loading questions from PDF...\n");
    const result = await loadQuestionsIntoVectorDB(pdfPath);

    // Display results
    console.log("\n" + "=".repeat(60));
    console.log("✅ QUESTIONS LOADED SUCCESSFULLY!");
    console.log("=".repeat(60));
    
    console.log("\n📊 STATISTICS:");
    console.log(`   Total Questions: ${result.stats.total}`);
    console.log(`   Technical Questions: ${result.stats.technical}`);
    console.log(`   HR Questions: ${result.stats.hr}`);
    
    console.log("\n📚 BY DOMAIN:");
    Object.entries(result.stats.domains).forEach(([domain, count]) => {
      console.log(`   ${domain}: ${count} questions`);
    });

    console.log("\n📂 BY CATEGORY:");
    Object.entries(result.stats.categories).forEach(([category, count]) => {
      console.log(`   ${category}: ${count} questions`);
    });

    console.log("\n⚡ BY DIFFICULTY:");
    console.log(`   Easy: ${result.stats.difficulty.easy}`);
    console.log(`   Medium: ${result.stats.difficulty.medium}`);
    console.log(`   Hard: ${result.stats.difficulty.hard}`);

    // Verify vector DB
    console.log("\n🔍 VECTOR DATABASE STATUS:");
    const stats = getVectorDBStats();
    console.log(`   Technical Collection: ${stats.technical} documents`);
    console.log(`   HR Collection: ${stats.hr} documents`);
    console.log(`   Total Collection: ${stats.total} documents`);
    console.log(`   Active Collections: ${stats.collections}`);

    console.log("\n" + "=".repeat(60));
    console.log("🎉 INITIALIZATION COMPLETE!");
    console.log("=".repeat(60));
    console.log("\n✨ RAG system is ready for intelligent question recommendations!\n");

  } catch (error) {
    console.error("\n" + "=".repeat(60));
    console.error("❌ INITIALIZATION FAILED!");
    console.error("=".repeat(60));
    console.error("\nError:", error.message);
    console.error("\nStack:", error.stack);
    process.exit(1);
  }
}

// Run initialization
initializeQuestions();
