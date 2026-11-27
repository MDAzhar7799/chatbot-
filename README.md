# 🤖 AI Chatbot — NLP & Transformer-Powered Multilingual Chat App

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.9-blue?style=for-the-badge&logo=python" />
  <img src="https://img.shields.io/badge/Flask-2.x-black?style=for-the-badge&logo=flask" />
  <img src="https://img.shields.io/badge/HuggingFace-Transformers-yellow?style=for-the-badge&logo=huggingface" />
  <img src="https://img.shields.io/badge/Socket.IO-Real--time-010101?style=for-the-badge&logo=socket.io" />
  <img src="https://img.shields.io/badge/SQLite-Database-003B57?style=for-the-badge&logo=sqlite" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" />
</p>

> A full-stack AI-powered chatbot web application with **real-time human-to-human messaging**, **multilingual translation** (Hindi, French, Spanish & more), **voice input**, **intent & sentiment analysis** using state-of-the-art NLP Transformer models.

---

## 🌟 Features

| Feature | Description |
|---|---|
| 🤖 **AI Chat** | Conversational AI powered by FLAN-T5 (google/flan-t5-small) |
| 🌐 **Multilingual Translation** | Translate all messages to Hindi, French, Spanish, Arabic, Chinese, Japanese & more |
| 💬 **Real-time Human Chat** | WebSocket-based live messaging between registered users |
| 🎙️ **Voice Input** | Speak your message using the browser's Speech Recognition API |
| 🎯 **Intent Detection** | Automatically detects user intent (greeting, food request, general chat, etc.) |
| ❤️ **Sentiment Analysis** | Analyses message sentiment (positive / neutral / negative) |
| ✕ **Remove Users** | Remove any contact from your chat list with one click |
| 🔔 **Read Receipts** | ✓ / ✓✓ delivery and read ticks like WhatsApp |
| 🔒 **Session-Based Auth** | Simple login/register with email — no password required |
| 📱 **Responsive UI** | Dark-themed modern interface that works on all screen sizes |

---

## 🖥️ Screenshots

> **AI Chat with Hindi Translation**  
> Type in English → AI responds in your selected language automatically.

> **Real-time Human Chat**  
> Live WebSocket chat with read receipts and multilingual message display.

---

## 🧠 Tech Stack

### Backend
- **Python 3.9**
- **Flask** — web framework
- **Flask-SocketIO** — real-time WebSocket messaging
- **Flask-SQLAlchemy** — ORM for SQLite
- **Flask-CORS** — Cross-Origin Resource Sharing

### AI / NLP
- **Hugging Face Transformers** — FLAN-T5 for AI response generation
- **PyTorch** — model inference
- **Zero-shot Intent Classification** — DistilBERT MNLI
- **Google Translate Free API** — accurate multilingual translation (no API key)
- **Google Input Tools** — Hinglish → Devanagari transliteration

### Frontend
- **HTML5 / CSS3 / Vanilla JavaScript**
- **Socket.IO (v4)** — real-time events
- **Web Speech API** — voice input

### Database
- **SQLite** (via Flask-SQLAlchemy)
- Tables: `User`, `Message`

---

## 🚀 Getting Started

### Prerequisites
- Python **3.9+**
- pip

### 1. Clone the repository
```bash
git clone https://github.com/MDAzhar7799/chatbot-.git
cd chatbot-
```

### 2. Install dependencies
```bash
pip install -r requirements.txt
```

### 3. Run the application
```bash
python app.py
```

### 4. Open in browser
```
http://127.0.0.1:5000
```

> **Note:** On first run, the app will download AI model weights (~300 MB) from Hugging Face. This may take a few minutes depending on your internet speed.

---

## 📁 Project Structure

```
AI chatbot/
│
├── app.py                      # Flask app — all routes & Socket.IO events
│
├── chatbot/
│   ├── chatbot.py              # Main pipeline (translate → intent → AI → translate back)
│   ├── inference.py            # FLAN-T5 response generation
│   ├── translation.py          # Google Translate free API + Hinglish transliteration
│   ├── sentiment.py            # Zero-shot sentiment analysis (DistilBERT)
│   ├── intent_classifier.py    # Intent classification
│   ├── tokenizer.py            # Text tokenization
│   ├── speech_to_text.py       # Voice input processing
│   └── text_to_speech.py       # TTS output
│
├── database/
│   ├── models.py               # SQLAlchemy User & Message models
│   └── chat_history.db         # SQLite database (auto-created)
│
├── static/
│   ├── css/style.css           # Dark-themed responsive UI styles
│   └── js/main.js              # Frontend logic (chat, translation, WebSocket)
│
├── templates/
│   └── index.html              # Single-page application template
│
├── utils/
│   ├── helper.py
│   └── preprocess.py
│
├── requirements.txt
├── .gitignore
└── README.md
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/login` | Login or register a user |
| `GET` | `/api/me` | Get current logged-in user |
| `POST` | `/api/logout` | Logout current user |
| `GET` | `/api/users` | Get all users (excluding self) |
| `GET` | `/api/messages/<id>` | Get message history with a user |
| `POST` | `/api/chat` | Send message to AI, get response |
| `POST` | `/api/translate_batch` | Translate a list of texts to target language |
| `DELETE` | `/api/remove_user/<id>` | Remove a user and all their messages |
| `POST` | `/api/clear_chat/<id>` | Clear chat history with a user |
| `POST` | `/api/clear_ai` | Clear AI conversation history |
| `POST` | `/api/settings` | Update user settings (background color) |

### Socket.IO Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `register` | Client → Server | Register user socket room |
| `private_message` | Client → Server | Send a message to another user |
| `receive_message` | Server → Client | Receive an incoming message |
| `message_sent` | Server → Client | Delivery confirmation (temp_id → real id) |
| `mark_read` | Client → Server | Mark messages as read |
| `read_receipt` | Server → Client | Notify sender messages were read |

---

## 🌐 Supported Languages

| Language | Code | Flag |
|----------|------|------|
| English | `en` | 🇬🇧 |
| Hindi | `hi` | 🇮🇳 |
| French | `fr` | 🇫🇷 |
| Spanish | `es` | 🇪🇸 |
| German | `de` | 🇩🇪 |
| Arabic | `ar` | 🇸🇦 |
| Chinese | `zh` | 🇨🇳 |
| Japanese | `ja` | 🇯🇵 |

---

## 🛠️ How Translation Works

```
User Message (any language)
        │
        ▼
Google Translate Free API  ──► Translated text in target language
        │ (if fails)
        ▼
Google Input Tools (Hinglish → Devanagari transliteration)
        │ (if fails)
        ▼
Return original text unchanged (never shows error prefix)
```

For **AI Chat** specifically:
```
User input  →  [translate to English]  →  FLAN-T5 AI  →  [translate response back]  →  User
```

---

## 👤 Author

**MD AZHAR**  
📧 mdazhark735@gmail.com  
🔗 [GitHub](https://github.com/MDAzhar7799)

---

## 📄 License

This project is licensed under the **MIT License** — feel free to use, modify, and distribute.

---

## ⭐ Support

If you found this project helpful, please give it a **star ⭐** on GitHub!

```
https://github.com/MDAzhar7799/chatbot-
```
