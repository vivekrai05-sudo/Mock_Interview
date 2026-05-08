import Groq from "groq-sdk";

// Lazy-initialize Groq client
let _groq = null;
const getGroq = () => {
  if (!_groq) {
    _groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return _groq;
};

/**
 * Generate embeddings using Groq's embedding model
 * Uses a lightweight approach with text hashing for demo purposes
 * In production, consider using dedicated embedding models like sentence-transformers
 * 
 * @param {string} text - Text to generate embeddings for
 * @returns {Promise<number[]>} - 384-dimensional embedding vector
 */
export const generateEmbedding = async (text) => {
  try {
    if (!text || typeof text !== "string" || text.trim().length === 0) {
      throw new Error("Text input is required for embedding generation.");
    }

    // Normalize text: lowercase, remove extra spaces
    const normalizedText = text.toLowerCase().trim().replace(/\s+/g, " ");

    // For demo purposes, we'll use a hybrid approach:
    // 1. Generate semantic features using Groq AI
    // 2. Create a deterministic embedding vector
    
    // Get semantic keywords from Groq for better context understanding
    const semanticPrompt = [
      {
        role: "system",
        content: `Extract 10 key semantic concepts from the text. Return only comma-separated keywords, no explanation.`,
      },
      {
        role: "user",
        content: normalizedText.slice(0, 500), // Limit to 500 chars for efficiency
      },
    ];

    let semanticKeywords = "";
    try {
      const response = await getGroq().chat.completions.create({
        messages: semanticPrompt,
        model: "llama-3.3-70b-versatile",
        temperature: 0.3,
        max_tokens: 100,
      });
      semanticKeywords = response?.choices?.[0]?.message?.content || "";
    } catch (error) {
      console.warn("[generateEmbedding] Semantic extraction failed, using fallback:", error.message);
      // Fallback: use first 10 words
      semanticKeywords = normalizedText.split(" ").slice(0, 10).join(", ");
    }

    // Create embedding vector (384 dimensions - standard for sentence-transformers)
    const embedding = createDeterministicEmbedding(normalizedText + " " + semanticKeywords);

    return embedding;
  } catch (error) {
    console.error("[generateEmbedding] Error:", error.message);
    throw new Error("Failed to generate embedding: " + error.message);
  }
};

/**
 * Generate embeddings for multiple texts in batch
 * More efficient than calling generateEmbedding multiple times
 * 
 * @param {string[]} texts - Array of texts to generate embeddings for
 * @returns {Promise<number[][]>} - Array of embedding vectors
 */
export const generateBatchEmbeddings = async (texts) => {
  try {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new Error("Texts array is required for batch embedding generation.");
    }

    // Process in parallel for efficiency
    const embeddings = await Promise.all(
      texts.map((text) => generateEmbedding(text))
    );

    return embeddings;
  } catch (error) {
    console.error("[generateBatchEmbeddings] Error:", error.message);
    throw new Error("Failed to generate batch embeddings: " + error.message);
  }
};

/**
 * Calculate cosine similarity between two embedding vectors
 * Used for semantic similarity comparison
 * 
 * @param {number[]} embedding1 - First embedding vector
 * @param {number[]} embedding2 - Second embedding vector
 * @returns {number} - Similarity score between 0 and 1
 */
export const calculateCosineSimilarity = (embedding1, embedding2) => {
  try {
    if (!Array.isArray(embedding1) || !Array.isArray(embedding2)) {
      throw new Error("Both embeddings must be arrays.");
    }

    if (embedding1.length !== embedding2.length) {
      throw new Error("Embeddings must have the same dimensions.");
    }

    // Calculate dot product
    let dotProduct = 0;
    let magnitude1 = 0;
    let magnitude2 = 0;

    for (let i = 0; i < embedding1.length; i++) {
      dotProduct += embedding1[i] * embedding2[i];
      magnitude1 += embedding1[i] * embedding1[i];
      magnitude2 += embedding2[i] * embedding2[i];
    }

    magnitude1 = Math.sqrt(magnitude1);
    magnitude2 = Math.sqrt(magnitude2);

    // Avoid division by zero
    if (magnitude1 === 0 || magnitude2 === 0) {
      return 0;
    }

    // Cosine similarity = dot product / (magnitude1 * magnitude2)
    const similarity = dotProduct / (magnitude1 * magnitude2);

    // Clamp between 0 and 1
    return Math.max(0, Math.min(1, similarity));
  } catch (error) {
    console.error("[calculateCosineSimilarity] Error:", error.message);
    return 0;
  }
};

/**
 * Create a deterministic embedding vector from text
 * Uses multiple hashing techniques for better semantic representation
 * 
 * @param {string} text - Input text
 * @returns {number[]} - 384-dimensional embedding vector
 */
function createDeterministicEmbedding(text) {
  const EMBEDDING_DIM = 384; // Standard dimension for sentence-transformers
  const embedding = new Array(EMBEDDING_DIM).fill(0);

  // Tokenize text
  const tokens = text.toLowerCase().split(/\s+/);
  const uniqueTokens = [...new Set(tokens)];

  // Feature 1: Token-based features (first 128 dimensions)
  uniqueTokens.forEach((token, idx) => {
    const hash = simpleHash(token);
    const position = hash % 128;
    embedding[position] += 1.0 / Math.sqrt(uniqueTokens.length);
  });

  // Feature 2: Bigram features (next 128 dimensions)
  for (let i = 0; i < tokens.length - 1; i++) {
    const bigram = tokens[i] + " " + tokens[i + 1];
    const hash = simpleHash(bigram);
    const position = 128 + (hash % 128);
    embedding[position] += 0.8 / Math.sqrt(tokens.length);
  }

  // Feature 3: Character n-gram features (last 128 dimensions)
  const charNgrams = extractCharNgrams(text, 3);
  charNgrams.forEach((ngram) => {
    const hash = simpleHash(ngram);
    const position = 256 + (hash % 128);
    embedding[position] += 0.6 / Math.sqrt(charNgrams.length);
  });

  // Normalize the embedding vector (L2 normalization)
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  if (magnitude > 0) {
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] /= magnitude;
    }
  }

  return embedding;
}

/**
 * Simple hash function for strings
 * @param {string} str - Input string
 * @returns {number} - Hash value
 */
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Extract character n-grams from text
 * @param {string} text - Input text
 * @param {number} n - N-gram size
 * @returns {string[]} - Array of n-grams
 */
function extractCharNgrams(text, n) {
  const ngrams = [];
  const cleanText = text.replace(/\s+/g, "");
  for (let i = 0; i <= cleanText.length - n; i++) {
    ngrams.push(cleanText.slice(i, i + n));
  }
  return ngrams;
}

/**
 * Calculate semantic similarity score between two texts
 * Convenience function that generates embeddings and calculates similarity
 * 
 * @param {string} text1 - First text
 * @param {string} text2 - Second text
 * @returns {Promise<number>} - Similarity score between 0 and 1
 */
export const calculateSemanticSimilarity = async (text1, text2) => {
  try {
    const [embedding1, embedding2] = await Promise.all([
      generateEmbedding(text1),
      generateEmbedding(text2),
    ]);

    return calculateCosineSimilarity(embedding1, embedding2);
  } catch (error) {
    console.error("[calculateSemanticSimilarity] Error:", error.message);
    return 0;
  }
};
