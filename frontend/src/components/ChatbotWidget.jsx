import { useState, useRef, useEffect, useContext } from 'react'
import { api } from '../lib/api.js'
import { AuthContext } from '../context/AuthContext.js'
import {
  X,
  Send,
  Sparkles,
  Bot,
  User,
  RotateCcw,
} from 'lucide-react'

// Common typos normalization map
const TYPO_MAP = {
  suger: 'sugar',
  sugeer: 'sugar',
  sugre: 'sugar',
  shugar: 'sugar',
  cholestrol: 'cholesterol',
  colestrol: 'cholesterol',
  appoinment: 'appointment',
  apointment: 'appointment',
  recept: 'receipt',
  receit: 'receipt',
  resut: 'result',
  repots: 'report',
  fastin: 'fasting',
}

function normalizeUserQuery(query) {
  let text = String(query || '').toLowerCase()
  Object.keys(TYPO_MAP).forEach((typo) => {
    const reg = new RegExp(`\\b${typo}\\b`, 'g')
    text = text.replace(reg, TYPO_MAP[typo])
  })
  return text
}

// Knowledge Base for LIS Assistant
const KNOWLEDGE_BASE = [
  {
    keywords: ['sugar', 'suger', 'fbs', 'hba1c', 'glucose', 'diabetes', 'fasting blood sugar'],
    response: `🩸 **Blood Sugar / Diabetes Test Info:**
- **Fasting Blood Sugar (FBS)**:
  - **Price**: LKR 650.00
  - **Fasting**: Requires **8 - 10 hours** of overnight fasting (only plain water permitted).
- **HbA1c (3-Month Diabetes Index)**:
  - **Price**: LKR 2,100.00
  - **Fasting**: **No fasting required**. You can eat normally.
*You can book both tests directly through your Patient Dashboard!*`,
  },
  {
    keywords: ['cbc', 'fbc', 'blood count', 'hemoglobin', 'wbc', 'platelet', 'anemia', 'blood test'],
    response: `🩸 **Full Blood Count (CBC / FBC):**
- **Price**: LKR 1,200.00
- **Parameters Measured**: Hemoglobin, WBC, Red Blood Cells (RBC), Platelet Count.
- **Fasting**: **No fasting required**.
- **Turnaround Time**: Same-day digital report sign-off.`,
  },
  {
    keywords: ['cholesterol', 'lipid', 'hdl', 'ldl', 'triglyceride', 'fat'],
    response: `🫀 **Lipid Profile (Cholesterol Panel):**
- **Price**: LKR 2,400.00
- **Parameters Measured**: Total Cholesterol, HDL, LDL, Triglycerides.
- **Fasting**: Requires **10 - 12 hours** of strict fasting overnight.`,
  },
  {
    keywords: ['thyroid', 'tsh', 't3', 't4'],
    response: `🦋 **Thyroid Profile (TSH / T3 / T4):**
- **Price**: LKR 3,500.00
- **Fasting**: No strict fasting required. Early morning specimen collection is recommended.`,
  },
  {
    keywords: ['kidney', 'creatinine', 'urea', 'renal'],
    response: `🩺 **Kidney Function Test (Serum Creatinine & Urea):**
- **Price**: LKR 1,800.00
- **Fasting**: 8 hours of fasting is recommended.`,
  },
  {
    keywords: ['fast', 'fasting', 'eat', 'food', 'water', 'breakfast', 'empty stomach'],
    response: `🩸 **Fasting Guidelines for Lab Tests:**
- **Fasting Blood Sugar (FBS)**: Fasting for **8 - 10 hours** overnight is required. Only plain water is permitted.
- **Lipid Profile**: Requires **10 - 12 hours** of strict fasting.
- **Full Blood Count (FBC / CBC)**: No fasting required.
- **HbA1c (Diabetes Index)**: No fasting required. You can eat normally.`,
  },
  {
    keywords: ['price', 'cost', 'fee', 'charge', 'rate', 'how much', 'lkr'],
    response: `💰 **Laboratory Diagnostic Test Directory & Rates:**
- **Complete Blood Count (CBC / FBC)**: LKR 1,200.00
- **Fasting Blood Sugar (FBS)**: LKR 650.00
- **HbA1c Profile**: LKR 2,100.00
- **Lipid Profile (Cholesterol Panel)**: LKR 2,400.00
- **Thyroid Function Test (TSH / T3 / T4)**: LKR 3,500.00
- **Kidney Function Test (Serum Creatinine / Urea)**: LKR 1,800.00
*Digital QR receipts with exact itemized prices are provided for every booking!*`,
  },
  {
    keywords: ['test', 'tests', 'panel', 'profile', 'checkup', 'directory', 'catalog', 'list', 'what tests'],
    response: `🧪 **Available Clinical Diagnostic Tests:**
- **Complete Blood Count (CBC)**: LKR 1,200.00
- **Fasting Blood Sugar (FBS)**: LKR 650.00
- **HbA1c Profile**: LKR 2,100.00
- **Lipid Profile (Cholesterol)**: LKR 2,400.00
- **Thyroid Profile (TSH)**: LKR 3,500.00
- **Kidney Function Test**: LKR 1,800.00
*Select any test on your Patient Portal to schedule your appointment!*`,
  },
  {
    keywords: ['hour', 'time', 'open', 'timing', 'working', 'schedule', 'sunday', 'weekend'],
    response: `🕒 **Clinical Laboratory Hours & Sample Collection:**
- **Monday – Saturday**: 6:30 AM – 7:00 PM
- **Sunday & Public Holidays**: 7:00 AM – 2:00 PM
- **Emergency Specimen Intake**: Open 24/7 for urgent clinical orders.`,
  },
  {
    keywords: ['book', 'appointment', 'schedule', 'register', 'how to book'],
    response: `📅 **How to Book a Laboratory Appointment:**
1. Log into your **Patient Portal**.
2. Click the **"Book Appointment"** button on your dashboard.
3. Select your desired diagnostic test profiles and appointment date/time.
4. Confirm your booking! A unique **Token Number** and **Sample Barcode** will be generated immediately.`,
  },
  {
    keywords: ['qr', 'code', 'receipt', 'digital receipt', 'verify', 'verification', 'barcode'],
    response: `📜 **Digital QR Receipt & Verification:**
- Every appointment includes an official **Digital QR Receipt**.
- Click **"Digital QR Receipt"** on any appointment card on your Patient Dashboard.
- Scanning the QR code displays your **Token Number**, itemized test prices, payment status, and verification seal!`,
  },
  {
    keywords: ['result', 'report', 'download', 'pdf', 'view report'],
    response: `📄 **Accessing Your Test Results & Medical PDF:**
- Once our Lab Technicians complete and sign off on your specimens, your status will change to **COMPLETED**.
- Click **"View Lab Report"** on your dashboard to inspect your multi-parameter results or download a certified PDF copy.`,
  },
  {
    keywords: ['2fa', 'two factor', 'security', 'otp', 'password', 'forgot password'],
    response: `🔒 **Security & Account Support:**
- **Forgot Password**: Click "Forgot your password?" on the Login screen to receive a 30-minute secure reset link via email.
- **Two-Factor Authentication (2FA)**: You can enable Email OTP or Authenticator App (TOTP) under your **Profile Settings**.`,
  },
  {
    keywords: ['location', 'address', 'where', 'find us', 'contact', 'phone'],
    response: `📍 **Lab Location & Contact Details:**
- **Address**: 124 Clinical Health Avenue, Medical Zone, Sector 4
- **Phone**: +94 (0) 11 234 5678 / +94 (0) 77 123 4567
- **Support Email**: support@lis-laboratory.org`,
  },
  {
    keywords: ['hi', 'hello', 'hey', 'greetings', 'good morning', 'good afternoon', 'good evening', 'who are you', 'help'],
    response: `👋 **Hello! Welcome to LIS HealthBot!**
I am your digital laboratory assistant. How can I help you today?

You can ask me about:
- 🩸 **Blood Tests & Fasting Rules** (e.g., FBS, Lipid, CBC, HbA1c)
- 💰 **Test Prices & Fees**
- 📅 **Appointment Booking & Token Numbers**
- 📜 **Digital QR Receipts & Verification**
- 🕒 **Lab Hours & Location**`,
  },
  {
    keywords: ['thank', 'thanks', 'thx', 'ok', 'okay', 'great', 'awesome', 'good', 'perfect'],
    response: `😊 You are very welcome! If you have any more questions about our clinical laboratory services, feel free to ask anytime. Have a healthy day!`,
  },
]

const QUICK_ACTIONS = [
  { label: 'Fasting Rules', query: 'What are the fasting rules for blood tests?' },
  { label: 'Test Prices', query: 'Show me test directory prices' },
  { label: 'Operating Hours', query: 'What are your working hours?' },
  { label: 'How to Book', query: 'How do I book an appointment?' },
  { label: 'QR Receipts', query: 'How does the Digital QR Receipt work?' },
]

function FormattedMessage({ text, isUser }) {
  if (!text) return null

  const lines = text.split('\n')

  return (
    <div className="space-y-1.5 leading-relaxed text-[13px] sm:text-[14px]">
      {lines.map((line, idx) => {
        const trimmed = line.trim()

        if (!trimmed) {
          return <div key={idx} className="h-1" />
        }

        const isBullet = /^[*\-•]\s+/.test(trimmed)
        const isNumbered = /^\d+\.\s+/.test(trimmed)

        let content = trimmed
        let bulletPrefix = null

        if (isBullet) {
          content = trimmed.replace(/^[*\-•]\s+/, '')
          bulletPrefix = (
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full mt-2 mr-2 shrink-0 ${
                isUser ? 'bg-white' : 'bg-blue-600 dark:bg-blue-400'
              }`}
            />
          )
        } else if (isNumbered) {
          const match = trimmed.match(/^(\d+\.)\s+/)
          if (match) {
            bulletPrefix = (
              <span
                className={`font-bold mr-1.5 shrink-0 ${
                  isUser ? 'text-blue-100' : 'text-blue-600 dark:text-blue-400'
                }`}
              >
                {match[1]}
              </span>
            )
            content = trimmed.replace(/^\d+\.\s+/, '')
          }
        }

        const parseInline = (str) => {
          const parts = str.split(/(\*\*.*?\*\*)/g)
          return parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong
                  key={pIdx}
                  className={
                    isUser
                      ? 'font-bold text-white'
                      : 'font-bold text-slate-900 dark:text-white'
                  }
                >
                  {part.slice(2, -2)}
                </strong>
              )
            }
            return part
          })
        }

        if (isBullet || isNumbered) {
          return (
            <div key={idx} className="flex items-start pl-0.5">
              {bulletPrefix}
              <div className="flex-1">{parseInline(content)}</div>
            </div>
          )
        }

        return (
          <div key={idx} className="leading-relaxed">
            {parseInline(content)}
          </div>
        )
      })}
    </div>
  )
}

export function ChatbotWidget() {
  const authContext = useContext(AuthContext)
  const currentUserId = authContext?.user?.id || authContext?.user?.email || 'guest'

  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: `👋 Hello! I am online and ready to assist you.

You can ask me about:
- 🧪 **Laboratory Tests & Fasting Preparation** (e.g., FBS, Lipid Profile)
- 💰 **Test Directory & Pricing** (in LKR)
- 📅 **Appointment Booking & Digital QR Receipts**
- 🕒 **Operating Hours & Lab Location**
- 📄 **Viewing / Downloading Lab Reports**

How can I help you with your laboratory queries today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])

  // Reset chat state when switching profiles or logging in/out
  useEffect(() => {
    const resetTimer = window.setTimeout(() => {
      setMessages([
        {
          id: `welcome-${currentUserId}`,
          sender: 'bot',
          text: `👋 Hello! I am online and ready to assist you.

You can ask me about:
- 🧪 **Laboratory Tests & Fasting Preparation** (e.g., FBS, Lipid Profile)
- 💰 **Test Directory & Pricing** (in LKR)
- 📅 **Appointment Booking & Digital QR Receipts**
- 🕒 **Operating Hours & Lab Location**
- 📄 **Viewing / Downloading Lab Reports**

How can I help you with your laboratory queries today?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
      setIsOpen(false)
    }, 0)

    return () => window.clearTimeout(resetTimer)
  }, [currentUserId])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [hasUnread, setHasUnread] = useState(true)

  const messagesEndRef = useRef(null)
  const messageIdRef = useRef(0)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    if (isOpen) {
      scrollToBottom()
    }
  }, [messages, isOpen])

  const handleOpen = () => {
    setIsOpen(true)
    setHasUnread(false)
  }

  const findMatchingResponse = (userText) => {
    const normalized = normalizeUserQuery(userText)

    let bestMatch = null
    let maxScore = 0

    for (const kb of KNOWLEDGE_BASE) {
      let score = 0
      for (const keyword of kb.keywords) {
        if (normalized.includes(keyword)) {
          score += keyword.length > 4 ? 3 : 2
        }
      }
      if (score > maxScore) {
        maxScore = score
        bestMatch = kb.response
      }
    }

    if (bestMatch) {
      return bestMatch
    }

    return `💡 **I'm here to help with your clinical laboratory queries!**

I didn't find an exact match for your question, but here is how I can assist you:

- 🩸 **Fasting Rules**: Ask *"Fasting rules for blood sugar or lipid profile"*
- 🧪 **Blood Sugar & Diabetes**: Ask *"Fasting Blood Sugar (FBS) price & rules"*
- 💰 **Test Prices & Catalog**: Ask *"Show all lab test prices"*
- 📅 **Bookings & QR Receipts**: Ask *"How to book an appointment"*
- 🕒 **Lab Hours & Location**: Ask *"What are your opening hours?"*

*For urgent medical emergencies, please call **+94 11 234 5678**.*`
  }

  const handleSendMessage = async (textToSend) => {
    const query = textToSend || input
    if (!query.trim()) return

    const userMessage = {
      id: `user-${++messageIdRef.current}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setMessages((prev) => [...prev, userMessage])
    if (!textToSend) setInput('')
    setIsTyping(true)

    try {
      const response = await api.post(
        '/chat',
        {
          message: query,
          history: messages.slice(-6),
        },
        { timeout: 8000 }
      )

      let responseText
      let isAiGenerated = false

      if (response.data && !response.data.useFallback && response.data.reply) {
        responseText = response.data.reply
        isAiGenerated = true
      } else {
        responseText = findMatchingResponse(query)
      }

      const botMessage = {
        id: `bot-${++messageIdRef.current}`,
        sender: 'bot',
        text: responseText,
        isAi: isAiGenerated,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages((prev) => [...prev, botMessage])
    } catch {
      const responseText = findMatchingResponse(query)
      const botMessage = {
        id: `bot-${++messageIdRef.current}`,
        sender: 'bot',
        text: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages((prev) => [...prev, botMessage])
    } finally {
      setIsTyping(false)
    }
  }

  const handleResetChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        sender: 'bot',
        text: `👋 Chat reset! I am ready for your next question. How can I assist you with laboratory services?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 print:hidden font-sans">
      {/* Floating Chatbot Toggle Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={handleOpen}
          className="group relative flex h-13 w-13 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 active:scale-95 transition-all duration-150"
          aria-label="Open Medical Assistant Chatbot"
        >
          <Bot className="h-6 w-6" aria-hidden="true" />
          {hasUnread && (
            <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
              <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-sky-500 border-2 border-white dark:border-slate-900"></span>
            </span>
          )}
        </button>
      )}

      {/* Chat Window Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="LIS HealthBot assistant"
          className="flex flex-col w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[82vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Bot className="h-5 w-5" aria-hidden="true" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-slate-900" />
              </div>
              <div>
                <h3 className="font-semibold text-sm leading-none flex items-center gap-1.5 text-white">
                  LIS HealthBot
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                </h3>
                <p className="text-[11px] text-slate-400 mt-1">Virtual Laboratory Assistant</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleResetChat}
                title="Reset Chat"
                aria-label="Reset chat conversation"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close Chat"
                aria-label="Close chat assistant"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50 dark:bg-slate-950/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'bot' && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white mt-0.5">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-xs'
                  }`}
                >
                  {msg.isAi && (
                    <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 mb-1 bg-blue-50 dark:bg-blue-950/70 px-2 py-0.5 rounded border border-blue-100 dark:border-blue-900">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" /> AI Assistant
                    </div>
                  )}

                  <FormattedMessage text={msg.text} isUser={msg.sender === 'user'} />

                  <div
                    className={`mt-1.5 text-[10px] font-medium tabular-nums ${
                      msg.sender === 'user' ? 'text-blue-100 text-right' : 'text-slate-400'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>

                {msg.sender === 'user' && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 mt-0.5">
                    <User className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs pl-1">
                <Bot className="h-3.5 w-3.5 animate-bounce motion-reduce:animate-none text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>LIS HealthBot is typing...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Action Suggestion Chips */}
          <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto flex gap-1.5 no-scrollbar">
            {QUICK_ACTIONS.map((action, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(action.query)}
                className="inline-flex shrink-0 items-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition"
              >
                {action.label}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSendMessage()
            }}
            className="flex items-center gap-2 p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <input
              type="text"
              aria-label="Ask LIS HealthBot a question"
              placeholder="Ask about fasting, prices, booking..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white disabled:opacity-40 hover:bg-blue-700 transition shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
