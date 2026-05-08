import React from 'react'
import { FaArrowLeft } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { motion } from "motion/react"
import { buildStyles, CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import jsPDF from "jspdf"
import axios from "axios"
import { SERVER_URL } from "../config"
import toast from "react-hot-toast"

function Step3Report({ report }) {
  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 text-lg">Loading Report...</p>
      </div>
    );
  }
  const navigate = useNavigate()
  const [expandedTranscript, setExpandedTranscript] = React.useState(null);
  const [emailSent, setEmailSent] = React.useState(false);
  const [emailSending, setEmailSending] = React.useState(false);

  const {
    finalScore = 0,
    confidence = 0,
    communication = 0,
    correctness = 0,
    delivery = 0,
    roadmap = null,
    questionWiseScore = [],
  } = report;

  const questionScoreData = questionWiseScore.map((score, index) => ({
    name: `Q${index + 1}`,
    score: score.score || 0
  }))

  const skills = [
    { label: "Confidence",    value: confidence },
    { label: "Communication", value: communication },
    { label: "Correctness",   value: correctness },
    { label: "Delivery",      value: delivery },
  ];

  let performanceText = "";
  let shortTagline = "";

  if (finalScore >= 8) {
    performanceText = "Ready for job opportunities.";
    shortTagline = "Excellent clarity and structured responses.";
  } else if (finalScore >= 5) {
    performanceText = "Needs minor improvement before interviews.";
    shortTagline = "Good foundation, refine articulation.";
  } else {
    performanceText = "Significant improvement required.";
    shortTagline = "Work on clarity and confidence.";
  }

  const score = finalScore;
  const percentage = (score / 10) * 100;


  const downloadPDF = async () => {
    const doc    = new jsPDF("p", "mm", "a4");
    const PW     = doc.internal.pageSize.getWidth();
    const PH     = doc.internal.pageSize.getHeight();
    const M      = 18;
    const CW     = PW - M * 2;
    const GREEN  = [16, 185, 129];
    const DARK   = [31, 41, 55];
    const GRAY   = [107, 114, 128];
    const LIGHT  = [249, 250, 251];
    const PURPLE = [139, 92, 246];
    const AMBER  = [245, 158, 11];
    const RED    = [239, 68, 68];
    const BLUE   = [59, 130, 246];
    const WHITE  = [255, 255, 255];

    const integrityScore = report.integrityScore || "High";
    const snapshots      = report.snapshots      || [];
    const role           = report.role           || "Software Developer";
    const mode           = report.mode           || "Technical";
    const candidateName  = report.userName       || "Candidate";
    const interviewDate  = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

    let y = 0;

    const addFooter = () => {
      const pg = doc.internal.getCurrentPageInfo().pageNumber;
      doc.setDrawColor(...GRAY); doc.setLineWidth(0.3);
      doc.line(M, PH - 12, PW - M, PH - 12);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...GRAY);
      doc.text("InterviewIQ.AI — Confidential Report", PW / 2, PH - 7, { align: "center" });
      doc.text(`Page ${pg}`, PW - M, PH - 7, { align: "right" });
    };

    const newPage = () => { addFooter(); doc.addPage(); y = M; };
    const checkY  = (n = 20) => { if (y + n > PH - 20) newPage(); };

    const sectionHeader = (title, color = GREEN) => {
      checkY(14);
      doc.setFillColor(...color); doc.rect(M, y, 3, 10, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...DARK);
      doc.text(title, M + 6, y + 7); y += 14;
    };

    const scoreBar = (label, value, barY, barX = M, barW = CW / 2 - 8) => {
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...DARK);
      doc.text(label, barX, barY);
      doc.setFillColor(229, 231, 235); doc.roundedRect(barX, barY + 2, barW, 4, 1, 1, "F");
      const fc = value >= 7 ? GREEN : value >= 5 ? AMBER : RED;
      doc.setFillColor(...fc); doc.roundedRect(barX, barY + 2, barW * Math.min(value / 10, 1), 4, 1, 1, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...fc);
      doc.text(`${value}/10`, barX + barW + 3, barY + 5);
    };

    // ── COVER PAGE ────────────────────────────────────────────────────────────
    doc.setFillColor(...GREEN); doc.rect(0, 0, PW, 45, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.setTextColor(...WHITE);
    doc.text("InterviewIQ.AI", PW / 2, 18, { align: "center" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text("AI-Powered Mock Interview Platform", PW / 2, 27, { align: "center" });
    doc.setFontSize(9); doc.text("INTERVIEW PERFORMANCE REPORT", PW / 2, 36, { align: "center" });

    doc.setFillColor(...LIGHT); doc.roundedRect(M, 55, CW, 50, 4, 4, "F");
    doc.setDrawColor(...GREEN); doc.setLineWidth(0.5); doc.roundedRect(M, 55, CW, 50, 4, 4, "S");
    doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...DARK);
    doc.text(candidateName, PW / 2, 72, { align: "center" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...GRAY);
    doc.text(`Role: ${role}   |   Mode: ${mode} Interview   |   Date: ${interviewDate}`, PW / 2, 82, { align: "center" });

    const scoreColor = finalScore >= 7 ? GREEN : finalScore >= 5 ? AMBER : RED;
    doc.setDrawColor(229, 231, 235); doc.setLineWidth(4); doc.circle(PW / 2, 130, 28, "S");
    doc.setDrawColor(...scoreColor); doc.circle(PW / 2, 130, 28, "S");
    doc.setFont("helvetica", "bold"); doc.setFontSize(26); doc.setTextColor(...scoreColor);
    doc.text(`${finalScore}`, PW / 2, 133, { align: "center" });
    doc.setFontSize(10); doc.setTextColor(...GRAY); doc.text("out of 10", PW / 2, 141, { align: "center" });

    const verdict = finalScore >= 8 ? "STRONG CANDIDATE" : finalScore >= 5 ? "NEEDS IMPROVEMENT" : "NOT READY";
    doc.setFillColor(...scoreColor); doc.roundedRect(PW / 2 - 30, 165, 60, 10, 3, 3, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...WHITE);
    doc.text(verdict, PW / 2, 171.5, { align: "center" });

    const integrityColor = integrityScore === "High" ? GREEN : integrityScore === "Medium" ? AMBER : RED;
    doc.setFillColor(...integrityColor); doc.roundedRect(PW / 2 - 22, 180, 44, 9, 3, 3, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...WHITE);
    doc.text(`Integrity: ${integrityScore}`, PW / 2, 185.5, { align: "center" });

    const metrics = [
      { label: "Confidence", value: confidence }, { label: "Communication", value: communication },
      { label: "Correctness", value: correctness }, { label: "Delivery", value: delivery },
    ];
    const cardW = (CW - 9) / 4;
    metrics.forEach((m, i) => {
      const cx2 = M + i * (cardW + 3);
      doc.setFillColor(...WHITE); doc.setDrawColor(229, 231, 235); doc.setLineWidth(0.3);
      doc.roundedRect(cx2, 198, cardW, 22, 2, 2, "FD");
      const mc = m.value >= 7 ? GREEN : m.value >= 5 ? AMBER : RED;
      doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(...mc);
      doc.text(`${m.value}`, cx2 + cardW / 2, 210, { align: "center" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(...GRAY);
      doc.text(m.label, cx2 + cardW / 2, 216, { align: "center" });
    });

    doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(...GRAY);
    doc.text(performanceText, PW / 2, 232, { align: "center" });
    doc.text(shortTagline, PW / 2, 239, { align: "center" });
    doc.setFillColor(...GREEN); doc.rect(0, PH - 18, PW, 18, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...WHITE);
    doc.text("This report is confidential and generated automatically by InterviewIQ.AI", PW / 2, PH - 8, { align: "center" });

    // ── PAGE 2: SUMMARY + PROCTORING ─────────────────────────────────────────
    newPage();
    sectionHeader("PERFORMANCE SUMMARY", GREEN);
    scoreBar("Confidence", confidence, y, M, CW / 2 - 8);
    scoreBar("Communication", communication, y, M + CW / 2 + 4, CW / 2 - 8);
    y += 14;
    scoreBar("Correctness", correctness, y, M, CW / 2 - 8);
    scoreBar("Delivery", delivery, y, M + CW / 2 + 4, CW / 2 - 8);
    y += 18;

    sectionHeader("QUESTION SCORE TREND", BLUE);
    const barAreaH = 35, barCount = questionWiseScore.length;
    const barSpacing = (CW - 10) / barCount;
    const barW2 = Math.min(12, barSpacing - 3);
    doc.setDrawColor(229, 231, 235); doc.setLineWidth(0.3);
    doc.line(M, y + barAreaH, M + CW, y + barAreaH);
    questionWiseScore.forEach((q, i) => {
      const bx = M + 5 + i * barSpacing, bh = (q.score / 10) * barAreaH, by = y + barAreaH - bh;
      const bc = q.score >= 7 ? GREEN : q.score >= 5 ? AMBER : RED;
      doc.setFillColor(...bc); doc.roundedRect(bx, by, barW2, bh, 1, 1, "F");
      doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(...GRAY);
      doc.text(`Q${i + 1}`, bx + barW2 / 2, y + barAreaH + 5, { align: "center" });
      doc.setTextColor(...bc); doc.text(`${q.score}`, bx + barW2 / 2, by - 1, { align: "center" });
    });
    y += barAreaH + 12;

    sectionHeader("PROCTORING & INTEGRITY REPORT", RED);
    doc.setFillColor(...integrityColor); doc.roundedRect(M, y, 50, 12, 3, 3, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...WHITE);
    doc.text(`Integrity: ${integrityScore}`, M + 25, y + 8, { align: "center" });
    const integrityDesc = integrityScore === "High"
      ? "No significant violations detected. Interview conducted with high integrity."
      : integrityScore === "Medium" ? "Minor violations detected. Review the log below."
      : "Multiple violations detected. Integrity of this interview is questionable.";
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...DARK);
    doc.text(doc.splitTextToSize(integrityDesc, CW - 60), M + 55, y + 5);
    y += 18;

    if (snapshots.length > 0) {
      checkY(55);
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...DARK);
      doc.text("Interview Monitoring Snapshots", M, y); y += 5;
      const snapW = 42, snapH = 32, snapGap = 4;
      snapshots.slice(0, 4).forEach((snap, i) => {
        const sx = M + i * (snapW + snapGap);
        try { doc.addImage(snap.imageData, "JPEG", sx, y, snapW, snapH); }
        catch {
          doc.setFillColor(229, 231, 235); doc.rect(sx, y, snapW, snapH, "F");
          doc.setFontSize(7); doc.setTextColor(...GRAY);
          doc.text("No image", sx + snapW / 2, y + snapH / 2, { align: "center" });
        }
        doc.setDrawColor(...GRAY); doc.setLineWidth(0.3); doc.rect(sx, y, snapW, snapH, "S");
        doc.setFont("helvetica", "normal"); doc.setFontSize(6.5); doc.setTextColor(...GRAY);
        doc.text(`Q${snap.questionIndex + 1} · ${snap.timestamp}`, sx + snapW / 2, y + snapH + 4, { align: "center" });
      });
      y += snapH + 10;
    }

    // ── PAGE 3+: QUESTION BREAKDOWN ───────────────────────────────────────────
    newPage();
    sectionHeader("DETAILED QUESTION BREAKDOWN", GREEN);

    questionWiseScore.forEach((q, i) => {
      checkY(50);
      const qScore = q.score ?? 0;
      const qColor = qScore >= 7 ? GREEN : qScore >= 5 ? AMBER : RED;

      doc.setFillColor(...qColor); doc.circle(M + 5, y + 5, 5, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...WHITE);
      doc.text(`Q${i + 1}`, M + 5, y + 7, { align: "center" });
      doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...GRAY);
      doc.text(`${(q.difficulty || "medium").toUpperCase()}`, M + 14, y + 4);
      doc.setFillColor(...qColor); doc.roundedRect(PW - M - 20, y, 20, 8, 2, 2, "F");
      doc.setTextColor(...WHITE); doc.setFontSize(8);
      doc.text(`${qScore}/10`, PW - M - 10, y + 5.5, { align: "center" });

      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...DARK);
      const qLines = doc.splitTextToSize(q.question || "", CW - 30);
      doc.text(qLines, M + 14, y + 10);
      y += 10 + qLines.length * 5;

      if (q.wpm > 0 || q.fillerCount > 0 || q.deliveryScore > 0) {
        const stats = [];
        if (q.deliveryScore > 0) stats.push(`Delivery: ${q.deliveryScore}/10`);
        if (q.wpm > 0) stats.push(`${q.wpm} wpm`);
        if (q.fillerCount > 0) stats.push(`${q.fillerCount} fillers`);
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...GRAY);
        doc.text(stats.join("   ·   "), M + 14, y); y += 6;
      }

      if (q.answer && q.answer.trim()) {
        checkY(18);
        const aLines = doc.splitTextToSize(q.answer, CW - 10);
        const aH = aLines.length * 4.5 + 10;
        doc.setFillColor(239, 246, 255); doc.roundedRect(M, y, CW, aH, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(...BLUE);
        doc.text("YOUR ANSWER", M + 4, y + 5);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DARK);
        doc.text(aLines, M + 4, y + 10); y += aH + 3;
      }

      if (q.feedback) {
        checkY(18);
        const fLines = doc.splitTextToSize(q.feedback, CW - 10);
        const fH = fLines.length * 4.5 + 10;
        doc.setFillColor(240, 253, 244); doc.roundedRect(M, y, CW, fH, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(...GREEN);
        doc.text("AI FEEDBACK", M + 4, y + 5);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DARK);
        doc.text(fLines, M + 4, y + 10); y += fH + 3;
      }

      if (q.modelAnswer && q.modelAnswer.trim()) {
        checkY(18);
        const mLines = doc.splitTextToSize(q.modelAnswer, CW - 10);
        const mH = mLines.length * 4.5 + 10;
        doc.setFillColor(245, 243, 255); doc.roundedRect(M, y, CW, mH, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.setTextColor(...PURPLE);
        doc.text("IDEAL ANSWER", M + 4, y + 5);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DARK);
        doc.text(mLines, M + 4, y + 10); y += mH + 3;
      }

      doc.setDrawColor(229, 231, 235); doc.setLineWidth(0.3);
      doc.line(M, y + 2, PW - M, y + 2); y += 8;
    });

    // ── LAST PAGE: ROADMAP ────────────────────────────────────────────────────
    if (roadmap) {
      newPage();
      sectionHeader("PERSONALIZED IMPROVEMENT ROADMAP", PURPLE);

      if (roadmap.overallSummary) {
        checkY(20);
        const sumLines = doc.splitTextToSize(roadmap.overallSummary, CW - 8);
        const sumH = sumLines.length * 5 + 10;
        doc.setFillColor(239, 246, 255); doc.roundedRect(M, y, CW, sumH, 2, 2, "F");
        doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(...DARK);
        doc.text(sumLines, M + 4, y + 7); y += sumH + 6;
      }

      const halfW = CW / 2 - 3, strengthsStart = y;
      if (roadmap.strengths?.length > 0) {
        const sLines = roadmap.strengths.map(s => `✓  ${s}`);
        const totalH = sLines.length * 6 + 14;
        doc.setFillColor(240, 253, 244); doc.roundedRect(M, y, halfW, totalH, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...GREEN);
        doc.text("YOUR STRENGTHS", M + 4, y + 7);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DARK);
        sLines.forEach((s, i) => doc.text(s, M + 4, y + 13 + i * 6));
      }
      if (roadmap.nextSteps?.length > 0) {
        const nx = M + halfW + 6;
        const nsLines = roadmap.nextSteps.map((s, i) => `${i + 1}.  ${s}`);
        const totalH2 = nsLines.length * 6 + 14;
        doc.setFillColor(245, 243, 255); doc.roundedRect(nx, strengthsStart, halfW, totalH2, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(...PURPLE);
        doc.text("NEXT STEPS", nx + 4, strengthsStart + 7);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DARK);
        nsLines.forEach((s, i) => doc.text(doc.splitTextToSize(s, halfW - 8), nx + 4, strengthsStart + 13 + i * 6));
      }
      y = strengthsStart + Math.max((roadmap.strengths?.length || 0), (roadmap.nextSteps?.length || 0)) * 6 + 18;

      if (roadmap.weakAreas?.length > 0) {
        checkY(10);
        doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...DARK);
        doc.text("AREAS TO IMPROVE", M, y); y += 6;
        roadmap.weakAreas.forEach((w) => {
          const lines = [`Reason: ${w.reason || ""}`, `Action: ${w.action || ""}`, w.resource ? `Resource: ${w.resource}` : null].filter(Boolean);
          const totalH3 = lines.length * 5 + 14;
          checkY(totalH3 + 4);
          doc.setFillColor(255, 251, 235); doc.setDrawColor(...AMBER); doc.setLineWidth(0.3);
          doc.roundedRect(M, y, CW, totalH3, 2, 2, "FD");
          doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...AMBER);
          doc.text(w.topic || "Topic", M + 4, y + 7);
          doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...DARK);
          lines.forEach((l, li) => doc.text(doc.splitTextToSize(l, CW - 8), M + 4, y + 13 + li * 5));
          y += totalH3 + 4;
        });
      }

      checkY(16); y += 4;
      doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(...GREEN);
      doc.text("Keep practicing. Every interview makes you stronger. — InterviewIQ.AI", PW / 2, y, { align: "center" });
    }

    addFooter();
    doc.save(`InterviewIQ_Report_${candidateName.replace(/\s+/g, "_")}.pdf`);

    // ── Auto-send email after PDF is generated ────────────────────────────────
    if (report.interviewId && !emailSent) {
      setEmailSending(true);
      try {
        // Get base64 string of the PDF (without data: prefix)
        const pdfBase64 = doc.output("datauristring").split(",")[1];
        await axios.post(
          `${SERVER_URL}/api/interview/send-report`,
          { interviewId: report.interviewId, pdfBase64 },
          { withCredentials: true }
        );
        setEmailSent(true);
        toast.success("Report sent to your email! 📧");
      } catch (e) {
        console.warn("[Email] Failed to send:", e.message);
        // Don't show error — PDF download already succeeded
      } finally {
        setEmailSending(false);
      }
    }
  };

  return (
    <div className='min-h-screen bg-gradient-to-br from-gray-50 to-green-50 px-4 sm:px-6 lg:px-10 py-8'>
      <div className='mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
        <div className='md:mb-10 w-full flex items-start gap-4 flex-wrap'>
          <button
            onClick={() => navigate("/history")}
            className='mt-1 p-3 rounded-full bg-white shadow hover:shadow-md transition'><FaArrowLeft className='text-gray-600' /></button>

          <div>
            <h1 className='text-3xl font-bold flex-nowrap text-gray-800'>
              Interview Analytics Dashboard
            </h1>
            <p className='text-gray-500 mt-2'>
              AI-powered performance insights
            </p>

          </div>
        </div>

        <button onClick={downloadPDF} className='bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl shadow-md transition-all duration-300 font-semibold text-sm sm:text-base text-nowrap'>
          {emailSending ? "Sending..." : emailSent ? "✓ Sent to Email" : "Download PDF"}
        </button>
      </div>


      <div className='grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8'>

        <div className='space-y-6'>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8 text-center">

            <h3 className="text-gray-500 mb-4 sm:mb-6 text-sm sm:text-base">
              Overall Performance
            </h3>
            <div className='relative w-20 h-20 sm:w-24 sm:h-24 mx-auto'>
              <CircularProgressbar
                value={percentage}
                text={`${score}/10`}
                styles={buildStyles({
                  textSize: "18px",
                  pathColor: "#10b981",
                  textColor: "#ef4444",
                  trailColor: "#e5e7eb",
                })}
              />
            </div>

            <p className="text-gray-400 mt-3 text-xs sm:text-sm">
              Out of 10
            </p>

            <div className="mt-4">
              <p className="font-semibold text-gray-800 text-sm sm:text-base">
                {performanceText}
              </p>
              <p className="text-gray-500 text-xs sm:text-sm mt-1">
                {shortTagline}
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-6">
              Skill Evaluation
            </h3>

            <div className='space-y-5'>
              {
                skills.map((s, i) => (
                  <div key={i}>
                    <div className='flex justify-between mb-2 text-sm sm:text-base'>

                      <span>{s.label}</span>
                      <span className='font-semibold text-green-600'>{s.value}</span>
                    </div>

                    <div className='bg-gray-200 h-2 sm:h-3 rounded-full'>
                      <div className='bg-green-500 h-full rounded-full'
                        style={{ width: `${s.value * 10}%` }}

                      ></div>

                    </div>


                  </div>
                ))
              }
            </div>

          </motion.div>


        </div>

        <div className='lg:col-span-2 space-y-6'>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-5 sm:p-8'>
            <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-4 sm:mb-6">
              Performance Trend
            </h3>

            <div className='h-64 sm:h-72'>

              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={questionScoreData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 10]} />
                  <Tooltip />
                  <Area type="monotone"
                    dataKey="score"
                    stroke="#22c55e"
                    fill="#bbf7d0"
                    strokeWidth={3} />


                </AreaChart>

              </ResponsiveContainer>


            </div>


          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-5 sm:p-8'>
            <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-6">
              Question Breakdown
            </h3>
            <div className='space-y-6'>
              {questionWiseScore.map((q, i) => (
                <div key={i} className='bg-gray-50 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-gray-200'>

                  <div className='flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4'>
                    <div>
                      <p className="text-xs text-gray-400">
                        Question {i + 1}
                      </p>

                      <p className="font-semibold text-gray-800 text-sm sm:text-base leading-relaxed">
                        {q.question || "Question not available"}
                      </p>
                    </div>


                    <div className='bg-green-100 text-green-600 px-3 py-1 rounded-full font-bold text-xs sm:text-sm w-fit'>
                      {q.score ?? 0}/10
                    </div>
                  </div>

                  <div className='bg-green-50 border border-green-200 p-4 rounded-lg mb-3'>
                    <p className='text-xs text-green-600 font-semibold mb-1'>
                      AI Feedback
                    </p>
                    <p className='text-sm text-gray-700 leading-relaxed'>

                      {q.feedback && q.feedback.trim() !== ""
                        ? q.feedback
                        : "No feedback available for this question."}
                    </p>
                  </div>

                  {/* Your Answer */}
                  {q.answer && q.answer.trim() && (
                    <div className='bg-gray-50 border border-gray-200 p-4 rounded-lg mb-3'>
                      <p className='text-xs text-gray-500 font-semibold mb-1'>
                        Your Answer
                      </p>
                      <p className='text-sm text-gray-600 leading-relaxed'>
                        {q.answer}
                      </p>
                    </div>
                  )}

                  {/* Ideal Answer */}
                  {q.modelAnswer && q.modelAnswer.trim() && (
                    <div className='bg-purple-50 border border-purple-200 p-4 rounded-lg'>
                      <p className='text-xs text-purple-600 font-semibold mb-1 flex items-center gap-1'>
                        <span>💡</span> Ideal Answer (What a great answer looks like)
                      </p>
                      <p className='text-sm text-purple-900 leading-relaxed'>
                        {q.modelAnswer}
                      </p>
                    </div>
                  )}

                </div>
              ))}
            </div>

          </motion.div>

          {/* ── Feature 3 & 4: Delivery + Transcript Replay ── */}
          {questionWiseScore.some(q => q.transcript || q.deliveryScore > 0) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-5 sm:p-8'>
              <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-6 flex items-center gap-2">
                🎙️ Voice Delivery & Transcript Replay
              </h3>
              <div className="space-y-4">
                {questionWiseScore.map((q, i) => (
                  (q.transcript || q.deliveryScore > 0) && (
                    <div key={i} className="border border-gray-200 rounded-xl overflow-hidden">
                      <button
                        onClick={() => setExpandedTranscript(expandedTranscript === i ? null : i)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition text-left"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-semibold text-gray-500">Q{i + 1}</span>
                          <div className="flex gap-2 flex-wrap">
                            {q.deliveryScore > 0 && (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                                q.deliveryScore >= 7 ? "bg-emerald-100 text-emerald-700" :
                                q.deliveryScore >= 5 ? "bg-yellow-100 text-yellow-700" :
                                "bg-red-100 text-red-700"
                              }`}>
                                Delivery {q.deliveryScore}/10
                              </span>
                            )}
                            {q.wpm > 0 && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">
                                {q.wpm} wpm
                              </span>
                            )}
                            {q.fillerCount > 0 && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold">
                                {q.fillerCount} fillers
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-gray-400 text-xs">{expandedTranscript === i ? "▲" : "▼"}</span>
                      </button>
                      {expandedTranscript === i && q.transcript && (
                        <div className="px-4 py-3 bg-white border-t border-gray-100">
                          <p className="text-xs text-gray-400 font-semibold mb-2">📝 What you said:</p>
                          <p className="text-sm text-gray-700 leading-relaxed italic">"{q.transcript}"</p>
                        </div>
                      )}
                    </div>
                  )
                ))}
              </div>
            </motion.div>
          )}

          {/* ── Feature 5: Personalized Improvement Roadmap ── */}
          {roadmap && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-5 sm:p-8'>
              <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-2 flex items-center gap-2">
                🗺️ Your Personalized Improvement Roadmap
              </h3>
              <p className="text-xs text-gray-400 mb-6">AI-generated based on your performance</p>

              {/* Overall summary */}
              {roadmap.overallSummary && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5">
                  <p className="text-sm text-blue-800 leading-relaxed">{roadmap.overallSummary}</p>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 mb-5">
                {/* Strengths */}
                {roadmap.strengths?.length > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-emerald-700 mb-3 flex items-center gap-1">
                      ✅ Your Strengths
                    </p>
                    <ul className="space-y-1.5">
                      {roadmap.strengths.map((s, i) => (
                        <li key={i} className="text-sm text-emerald-800 flex items-start gap-2">
                          <span className="text-emerald-500 mt-0.5">•</span>{s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Next Steps */}
                {roadmap.nextSteps?.length > 0 && (
                  <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-purple-700 mb-3 flex items-center gap-1">
                      🚀 Next Steps
                    </p>
                    <ul className="space-y-1.5">
                      {roadmap.nextSteps.map((s, i) => (
                        <li key={i} className="text-sm text-purple-800 flex items-start gap-2">
                          <span className="text-purple-400 font-bold mt-0.5">{i + 1}.</span>{s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Weak areas with actions */}
              {roadmap.weakAreas?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-3">📚 Areas to Improve</p>
                  <div className="space-y-3">
                    {roadmap.weakAreas.map((w, i) => (
                      <div key={i} className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <p className="text-sm font-semibold text-amber-800">{w.topic}</p>
                          <span className="text-xs bg-amber-200 text-amber-800 px-2 py-0.5 rounded-full font-medium flex-shrink-0">Improve</span>
                        </div>
                        <p className="text-xs text-amber-700 mb-2">{w.reason}</p>
                        <div className="flex items-start gap-2">
                          <span className="text-xs text-amber-600 font-semibold flex-shrink-0">Action:</span>
                          <p className="text-xs text-amber-700">{w.action}</p>
                        </div>
                        {w.resource && (
                          <div className="flex items-start gap-2 mt-1">
                            <span className="text-xs text-amber-600 font-semibold flex-shrink-0">Resource:</span>
                            <p className="text-xs text-amber-700">{w.resource}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}





        </div>
      </div>

    </div>
  )
}

export default Step3Report
