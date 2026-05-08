# 🎯 InterviewIQ - AI-Powered Interview Platform

[![React](https://img.shields.io/badge/React-19.0-blue.svg)](https://reactjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-green.svg)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-brightgreen.svg)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 🚀 Overview

**InterviewIQ** is an intelligent AI-powered interview platform that revolutionizes the hiring process with real-time proctoring, automated evaluation, and instant performance reports. Built for the modern remote hiring landscape.

### ✨ Key Features

- 🤖 **RAG-Based Question Generation** - Personalized questions using Retrieval Augmented Generation
- 👁️ **Real-Time Proctoring** - Advanced face detection and cheating prevention
- 📊 **AI Performance Metrics** - Objective scoring for communication, confidence, and stress levels
- 📄 **Automated PDF Reports** - Detailed analysis with charts and insights
- 📧 **Email Delivery** - Automatic report distribution
- 🔒 **Secure & Private** - Browser-based processing, GDPR compliant

---

## 🛠️ Technology Stack

### Frontend
- **React 19** - Modern UI library
- **Redux Toolkit** - State management
- **Tailwind CSS** - Styling
- **face-api.js** - Face detection & analysis
- **Vite** - Fast build tool
- **Recharts** - Data visualization
- **jsPDF** - PDF generation

### Backend
- **Node.js & Express** - Server framework
- **MongoDB** - Database
- **Groq AI** - LLM integration (llama-3.3-70b)
- **JWT** - Authentication
- **Nodemailer** - Email service
- **Multer** - File uploads

### AI/ML
- **RAG System** - Custom vector database
- **TensorFlow.js** - Face detection models
- **Semantic Search** - Question matching

---

## 📦 Installation

### Prerequisites
- Node.js 18+ 
- MongoDB
- npm or yarn

### Clone Repository
```bash
git clone https://github.com/vivekrai05-sudo/Mock_Interview.git
cd Mock_Interview
```

### Backend Setup
```bash
cd server
npm install
```

Create `.env` file in server directory:
```env
PORT=8000
MONGODB_URL=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GROQ_API_KEY=your_groq_api_key
CLIENT_URL=http://localhost:5173
GMAIL_USER=your_gmail
GMAIL_APP_PASSWORD=your_app_password
```

Start server:
```bash
npm run dev
```

### Frontend Setup
```bash
cd client
npm install
npm run dev
```

---

## 🎯 How It Works

### 1. **Setup Phase**
- Candidate logs in and uploads resume
- Selects interview type (Technical/HR/Mixed)
- System performs camera and face detection test

### 2. **Interview Phase**
- AI generates personalized questions using RAG
- Real-time proctoring monitors:
  - Face detection (multiple faces, face absence)
  - Tab changes and window focus
  - Facial expressions (7 emotions)
  - Cheating attempts

### 3. **Evaluation Phase**
- AI analyzes answers using Groq LLM
- Calculates performance metrics:
  - Communication Score
  - Confidence Level
  - Stress Detection
- Generates detailed PDF report
- Sends email automatically

---

## 🔐 Security Features

- ✅ JWT-based authentication
- ✅ Password hashing with bcrypt
- ✅ Rate limiting on APIs
- ✅ CORS protection
- ✅ Helmet security headers
- ✅ Input validation
- ✅ Browser-based face processing (no video upload)

---

## 📊 Performance Metrics

### Communication Score
- Answer quality and clarity
- Vocabulary richness
- Grammar and coherence
- Response time

### Confidence Level
- Eye contact duration
- Facial expressions
- Posture stability
- Voice modulation

### Stress Detection
- Facial micro-expressions
- Blink rate analysis
- Head movement tracking
- Response hesitation

---

## 🎨 Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Interview Session
![Interview](screenshots/interview.png)

### Performance Report
![Report](screenshots/report.png)

---

## 🚀 Deployment

### Backend
- Deploy on Railway, Render, or Heroku
- Set environment variables
- Connect MongoDB Atlas

### Frontend
- Deploy on Vercel or Netlify
- Update API endpoints
- Configure environment variables

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Vivek Rai**
- GitHub: [@vivekrai05-sudo](https://github.com/vivekrai05-sudo)
- LinkedIn: [Your LinkedIn](https://linkedin.com/in/yourprofile)

---

## 🙏 Acknowledgments

- face-api.js for face detection
- Groq for AI capabilities
- MongoDB Atlas for database hosting
- Open source community

---

## 📞 Support

For support, email vivek01234bxr@gmail.com or create an issue in this repository.

---

**⭐ Star this repo if you find it helpful!**
