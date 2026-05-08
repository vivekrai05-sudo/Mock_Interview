import { generateEmbedding, calculateCosineSimilarity } from "./embedding.service.js";

/**
 * In-memory Vector Database Service
 * Implements RAG (Retrieval-Augmented Generation) capabilities
 * 
 * Features:
 * - Semantic search using cosine similarity
 * - Multi-index support for different data types
 * - Metadata filtering
 * - Hybrid search (semantic + keyword)
 * 
 * For production: Consider using ChromaDB, Pinecone, or Weaviate
 */

class VectorDatabase {
  constructor() {
    // Store collections: { collectionName: { id: { embedding, metadata, text } } }
    this.collections = new Map();
    
    // Index for fast keyword search
    this.keywordIndex = new Map();
    
    console.log("[VectorDB] Initialized in-memory vector database");
  }

  /**
   * Create or get a collection
   * @param {string} collectionName - Name of the collection
   * @returns {Map} - Collection map
   */
  getCollection(collectionName) {
    if (!this.collections.has(collectionName)) {
      this.collections.set(collectionName, new Map());
      this.keywordIndex.set(collectionName, new Map());
      console.log(`[VectorDB] Created collection: ${collectionName}`);
    }
    return this.collections.get(collectionName);
  }

  /**
   * Add a document to the vector database
   * @param {string} collectionName - Collection to add to
   * @param {string} id - Unique document ID
   * @param {string} text - Document text
   * @param {object} metadata - Additional metadata
   * @returns {Promise<boolean>} - Success status
   */
  async addDocument(collectionName, id, text, metadata = {}) {
    try {
      if (!text || typeof text !== "string") {
        throw new Error("Text is required and must be a string.");
      }

      // Generate embedding
      const embedding = await generateEmbedding(text);

      // Store in collection
      const collection = this.getCollection(collectionName);
      collection.set(id, {
        id,
        text,
        embedding,
        metadata,
        createdAt: new Date(),
      });

      // Update keyword index
      this.updateKeywordIndex(collectionName, id, text);

      console.log(`[VectorDB] Added document ${id} to ${collectionName}`);
      return true;
    } catch (error) {
      console.error(`[VectorDB] Error adding document:`, error.message);
      return false;
    }
  }

  /**
   * Add multiple documents in batch
   * @param {string} collectionName - Collection to add to
   * @param {Array<{id: string, text: string, metadata: object}>} documents
   * @returns {Promise<number>} - Number of successfully added documents
   */
  async addDocuments(collectionName, documents) {
    try {
      let successCount = 0;
      
      // Process in parallel for efficiency
      const results = await Promise.allSettled(
        documents.map((doc) =>
          this.addDocument(collectionName, doc.id, doc.text, doc.metadata || {})
        )
      );

      results.forEach((result) => {
        if (result.status === "fulfilled" && result.value) {
          successCount++;
        }
      });

      console.log(`[VectorDB] Added ${successCount}/${documents.length} documents to ${collectionName}`);
      return successCount;
    } catch (error) {
      console.error(`[VectorDB] Error adding batch documents:`, error.message);
      return 0;
    }
  }

  /**
   * Semantic search using vector similarity
   * @param {string} collectionName - Collection to search
   * @param {string} queryText - Search query
   * @param {number} topK - Number of results to return
   * @param {object} filter - Metadata filter (optional)
   * @returns {Promise<Array>} - Array of search results with scores
   */
  async semanticSearch(collectionName, queryText, topK = 5, filter = null) {
    try {
      const collection = this.getCollection(collectionName);
      
      if (collection.size === 0) {
        console.warn(`[VectorDB] Collection ${collectionName} is empty`);
        return [];
      }

      // Generate query embedding
      const queryEmbedding = await generateEmbedding(queryText);

      // Calculate similarities
      const results = [];
      
      for (const [id, doc] of collection.entries()) {
        // Apply metadata filter if provided
        if (filter && !this.matchesFilter(doc.metadata, filter)) {
          continue;
        }

        const similarity = calculateCosineSimilarity(queryEmbedding, doc.embedding);
        
        results.push({
          id: doc.id,
          text: doc.text,
          metadata: doc.metadata,
          score: similarity,
        });
      }

      // Sort by similarity score (descending) and return top K
      results.sort((a, b) => b.score - a.score);
      const topResults = results.slice(0, topK);

      console.log(`[VectorDB] Semantic search in ${collectionName}: found ${topResults.length} results`);
      return topResults;
    } catch (error) {
      console.error(`[VectorDB] Error in semantic search:`, error.message);
      return [];
    }
  }

  /**
   * Hybrid search: combines semantic and keyword search
   * @param {string} collectionName - Collection to search
   * @param {string} queryText - Search query
   * @param {number} topK - Number of results to return
   * @param {number} semanticWeight - Weight for semantic search (0-1)
   * @returns {Promise<Array>} - Array of search results with combined scores
   */
  async hybridSearch(collectionName, queryText, topK = 5, semanticWeight = 0.7) {
    try {
      // Get semantic search results
      const semanticResults = await this.semanticSearch(collectionName, queryText, topK * 2);

      // Get keyword search results
      const keywordResults = this.keywordSearch(collectionName, queryText, topK * 2);

      // Combine and re-rank
      const combinedScores = new Map();

      semanticResults.forEach((result) => {
        combinedScores.set(result.id, {
          ...result,
          combinedScore: result.score * semanticWeight,
        });
      });

      keywordResults.forEach((result) => {
        const existing = combinedScores.get(result.id);
        if (existing) {
          existing.combinedScore += result.score * (1 - semanticWeight);
        } else {
          combinedScores.set(result.id, {
            ...result,
            combinedScore: result.score * (1 - semanticWeight),
          });
        }
      });

      // Sort by combined score and return top K
      const results = Array.from(combinedScores.values())
        .sort((a, b) => b.combinedScore - a.combinedScore)
        .slice(0, topK);

      console.log(`[VectorDB] Hybrid search in ${collectionName}: found ${results.length} results`);
      return results;
    } catch (error) {
      console.error(`[VectorDB] Error in hybrid search:`, error.message);
      return [];
    }
  }

  /**
   * Keyword-based search (BM25-like scoring)
   * @param {string} collectionName - Collection to search
   * @param {string} queryText - Search query
   * @param {number} topK - Number of results to return
   * @returns {Array} - Array of search results with scores
   */
  keywordSearch(collectionName, queryText, topK = 5) {
    try {
      const collection = this.getCollection(collectionName);
      const queryTokens = queryText.toLowerCase().split(/\s+/);

      const results = [];

      for (const [id, doc] of collection.entries()) {
        const docTokens = doc.text.toLowerCase().split(/\s+/);
        let score = 0;

        // Calculate term frequency score
        queryTokens.forEach((token) => {
          const tf = docTokens.filter((t) => t === token).length;
          if (tf > 0) {
            score += Math.log(1 + tf);
          }
        });

        if (score > 0) {
          results.push({
            id: doc.id,
            text: doc.text,
            metadata: doc.metadata,
            score: score / queryTokens.length, // Normalize by query length
          });
        }
      }

      results.sort((a, b) => b.score - a.score);
      return results.slice(0, topK);
    } catch (error) {
      console.error(`[VectorDB] Error in keyword search:`, error.message);
      return [];
    }
  }

  /**
   * Get document by ID
   * @param {string} collectionName - Collection name
   * @param {string} id - Document ID
   * @returns {object|null} - Document or null if not found
   */
  getDocument(collectionName, id) {
    const collection = this.getCollection(collectionName);
    return collection.get(id) || null;
  }

  /**
   * Delete document by ID
   * @param {string} collectionName - Collection name
   * @param {string} id - Document ID
   * @returns {boolean} - Success status
   */
  deleteDocument(collectionName, id) {
    try {
      const collection = this.getCollection(collectionName);
      const deleted = collection.delete(id);
      
      if (deleted) {
        // Clean up keyword index
        const keywordIdx = this.keywordIndex.get(collectionName);
        if (keywordIdx) {
          for (const [keyword, ids] of keywordIdx.entries()) {
            ids.delete(id);
            if (ids.size === 0) {
              keywordIdx.delete(keyword);
            }
          }
        }
        console.log(`[VectorDB] Deleted document ${id} from ${collectionName}`);
      }
      
      return deleted;
    } catch (error) {
      console.error(`[VectorDB] Error deleting document:`, error.message);
      return false;
    }
  }

  /**
   * Clear entire collection
   * @param {string} collectionName - Collection name
   * @returns {boolean} - Success status
   */
  clearCollection(collectionName) {
    try {
      this.collections.delete(collectionName);
      this.keywordIndex.delete(collectionName);
      console.log(`[VectorDB] Cleared collection: ${collectionName}`);
      return true;
    } catch (error) {
      console.error(`[VectorDB] Error clearing collection:`, error.message);
      return false;
    }
  }

  /**
   * Get collection statistics
   * @param {string} collectionName - Collection name
   * @returns {object} - Statistics object
   */
  getStats(collectionName) {
    const collection = this.getCollection(collectionName);
    return {
      collectionName,
      documentCount: collection.size,
      totalCollections: this.collections.size,
    };
  }

  /**
   * Update keyword index for fast keyword search
   * @private
   */
  updateKeywordIndex(collectionName, id, text) {
    const keywordIdx = this.keywordIndex.get(collectionName);
    const tokens = text.toLowerCase().split(/\s+/);

    tokens.forEach((token) => {
      if (!keywordIdx.has(token)) {
        keywordIdx.set(token, new Set());
      }
      keywordIdx.get(token).add(id);
    });
  }

  /**
   * Check if document metadata matches filter
   * @private
   */
  matchesFilter(metadata, filter) {
    for (const [key, value] of Object.entries(filter)) {
      if (metadata[key] !== value) {
        return false;
      }
    }
    return true;
  }
}

// Singleton instance
const vectorDB = new VectorDatabase();

export default vectorDB;

/**
 * Initialize question bank for RAG-based recommendations
 * Pre-populate with common interview questions
 */
export const initializeQuestionBank = async () => {
  try {
    console.log("[VectorDB] Initializing question bank...");

    const technicalQuestions = [
      { id: "tech_1", text: "Explain the difference between abstract classes and interfaces in object-oriented programming.", category: "OOP", difficulty: "medium" },
      { id: "tech_2", text: "What is polymorphism and how is it implemented in your preferred programming language?", category: "OOP", difficulty: "medium" },
      { id: "tech_3", text: "Describe the SOLID principles and give examples of each.", category: "Design", difficulty: "hard" },
      { id: "tech_4", text: "What is database normalization and why is it important?", category: "Database", difficulty: "medium" },
      { id: "tech_5", text: "Explain the difference between SQL and NoSQL databases. When would you use each?", category: "Database", difficulty: "medium" },
      { id: "tech_6", text: "What is a deadlock in operating systems and how can it be prevented?", category: "OS", difficulty: "hard" },
      { id: "tech_7", text: "Explain the concept of RESTful APIs and their key principles.", category: "API", difficulty: "medium" },
      { id: "tech_8", text: "What is the difference between authentication and authorization?", category: "Security", difficulty: "easy" },
      { id: "tech_9", text: "Describe how you would optimize a slow database query.", category: "Performance", difficulty: "hard" },
      { id: "tech_10", text: "What are microservices and what are their advantages over monolithic architecture?", category: "Architecture", difficulty: "hard" },
      { id: "tech_11", text: "Explain the concept of closures in JavaScript with an example.", category: "JavaScript", difficulty: "medium" },
      { id: "tech_12", text: "What is the difference between synchronous and asynchronous programming?", category: "Concurrency", difficulty: "medium" },
      { id: "tech_13", text: "Describe the MVC design pattern and its benefits.", category: "Design", difficulty: "medium" },
      { id: "tech_14", text: "What is dependency injection and why is it useful?", category: "Design", difficulty: "medium" },
      { id: "tech_15", text: "Explain the CAP theorem in distributed systems.", category: "Distributed", difficulty: "hard" },
    ];

    const hrQuestions = [
      { id: "hr_1", text: "Describe a challenging project you worked on and how you overcame obstacles.", category: "Experience", difficulty: "medium" },
      { id: "hr_2", text: "How do you handle conflicts within a team?", category: "Teamwork", difficulty: "medium" },
      { id: "hr_3", text: "Tell me about a time when you had to learn a new technology quickly.", category: "Learning", difficulty: "easy" },
      { id: "hr_4", text: "How do you prioritize tasks when working on multiple projects?", category: "Time Management", difficulty: "medium" },
      { id: "hr_5", text: "Describe your ideal work environment and team culture.", category: "Culture Fit", difficulty: "easy" },
      { id: "hr_6", text: "What motivates you in your professional career?", category: "Motivation", difficulty: "easy" },
      { id: "hr_7", text: "How do you handle constructive criticism?", category: "Growth", difficulty: "medium" },
      { id: "hr_8", text: "Describe a situation where you had to make a difficult decision.", category: "Decision Making", difficulty: "hard" },
      { id: "hr_9", text: "How do you stay updated with the latest technology trends?", category: "Learning", difficulty: "easy" },
      { id: "hr_10", text: "Tell me about a time when you failed and what you learned from it.", category: "Growth", difficulty: "hard" },
    ];

    // Add technical questions
    await vectorDB.addDocuments(
      "technical_questions",
      technicalQuestions.map((q) => ({
        id: q.id,
        text: q.text,
        metadata: { category: q.category, difficulty: q.difficulty, type: "technical" },
      }))
    );

    // Add HR questions
    await vectorDB.addDocuments(
      "hr_questions",
      hrQuestions.map((q) => ({
        id: q.id,
        text: q.text,
        metadata: { category: q.category, difficulty: q.difficulty, type: "hr" },
      }))
    );

    console.log("[VectorDB] Question bank initialized successfully");
    console.log(`[VectorDB] Technical questions: ${technicalQuestions.length}`);
    console.log(`[VectorDB] HR questions: ${hrQuestions.length}`);
    
    return true;
  } catch (error) {
    console.error("[VectorDB] Error initializing question bank:", error.message);
    return false;
  }
};
