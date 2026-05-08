import express from "express";
import dotenv from "dotenv";
dotenv.config();
import connectDb from "./config/connectDb.js";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { generalLimiter } from "./middlewares/rateLimiter.js";
import { ensureDirectories } from "./utils/ensureDirectories.js";
import { validateEnv } from "./utils/validateEnv.js";
import { initializeQuestionBank } from "./services/vectordb.service.js";
import { loadQuestionsIntoVectorDB, getVectorDBStats } from "./services/question-loader.service.js";
import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import interviewRouter from "./routes/interview.route.js";
import paymentRouter from "./routes/payment.route.js";
import ragRouter from "./routes/rag.route.js";

// ── Validate environment variables ────────────────────────────────────────────
validateEnv();

const app = express();

// ── Ensure required directories exist ─────────────────────────────────────────
ensureDirectories();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// ── CORS — manual, full control ───────────────────────────────────────────────
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(",").map((o) => o.trim())
  : ["http://localhost:5173"];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

// ── Global rate limiter ───────────────────────────────────────────────────────
app.use(generalLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/interview", interviewRouter);
app.use("/api/payment", paymentRouter);
app.use("/api/rag", ragRouter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("[Server Error]", err.message);
  res.status(500).json({ message: "Internal server error" });
});

const PORT = process.env.PORT || 6000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  connectDb();
  
  // Initialize RAG Vector Database with questions from PDF
  console.log("\n" + "=".repeat(60));
  console.log("🚀 INITIALIZING RAG SYSTEM");
  console.log("=".repeat(60));
  
  try {
    // Load questions from PDF into vector database
    console.log("\n📄 Loading questions from PDF...");
    const result = await loadQuestionsIntoVectorDB();
    
    console.log("\n✅ Questions loaded successfully!");
    console.log(`   Total: ${result.stats.total} questions`);
    console.log(`   Technical: ${result.stats.technical} questions`);
    console.log(`   HR: ${result.stats.hr} questions`);
    
    // Verify vector DB status
    const stats = getVectorDBStats();
    console.log("\n🔍 Vector Database Status:");
    console.log(`   Technical Collection: ${stats.technical} documents`);
    console.log(`   HR Collection: ${stats.hr} documents`);
    console.log(`   Total Documents: ${stats.total}`);
    
    console.log("\n" + "=".repeat(60));
    console.log("✨ RAG SYSTEM READY!");
    console.log("=".repeat(60) + "\n");
  } catch (error) {
    console.error("\n❌ RAG initialization failed:", error.message);
    console.error("⚠️  Server will continue but RAG features may not work\n");
  }
});
