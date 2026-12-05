// PHARMA SEVEN - Progressive Human-Style AI Knowledge & All-India Multilingual Support Engine
// Default: English | Sticky auto-switch to Marathi, Hindi, Gujarati, Tamil, Telugu, Kannada, Bengali, Malayalam, Punjabi.
// Tier-1 (Short direct answer to exact module/question asked) -> Tier-2 (Deep walkthrough when user follows up).

export type IndianLanguageCode = 'en' | 'mr' | 'hi' | 'gu' | 'ta' | 'te' | 'kn' | 'bn' | 'ml' | 'pa';

export interface SupportChatTurn {
  role: 'user' | 'assistant';
  text: string;
  language?: string;
}

export interface SupportClientContext {
  currentTab?: string;
  routePath?: string;
  isDesktopElectron?: boolean;
  isOnline?: boolean;
  scannerConnected?: boolean;
  scannerCount?: number;
  scannerDevices?: Array<{ label?: string; kind?: string }>;
  businessType?: string;
  activeRole?: string;
  storeName?: string;
  tenantCode?: string;
  licenseStatus?: string;
  daysRemaining?: number | null;
  pendingSyncCount?: number;
  recentError?: string;
  preferredLang?: IndianLanguageCode | 'auto';
}

export interface SupportSuggestedAction {
  id: string;
  label: string;
  type: 'NAVIGATE' | 'OPEN_SHORTCUTS' | 'RUN_DIAGNOSTICS' | 'ESCALATE' | 'RETRY_SYNC' | 'RETRY_SCANNER';
  target?: string;
}

export interface SupportBotReply {
  reply: string;
  language: IndianLanguageCode;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  topic: string;
  shouldEscalate: boolean;
  escalationReason?: string;
  suggestedActions: SupportSuggestedAction[];
  followUpChips: string[];
  engine: 'CLAUDE_SONNET' | 'CHATGPT_OPENAI' | 'GEMINI_FLASH' | 'AI_GATEWAY' | 'PHARMASEVEN_AI_ENGINE';
  providerLabel?: string;
}

export const INDIAN_LANGUAGE_NAMES: Record<IndianLanguageCode, string> = {
  en: 'English',
  mr: 'Marathi (मराठी)',
  hi: 'Hindi (हिंदी)',
  gu: 'Gujarati (ગુજરાતી)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  kn: 'Kannada (ಕನ್ನಡ)',
  bn: 'Bengali (বাংলা)',
  ml: 'Malayalam (മലയാളം)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)'
};

export const OFFICIAL_SUPPORT_CHANNELS = {
  company: 'CODESSEVEN Support Desk',
  phone: '+91 98220 77889',
  whatsappNumber: '919822077889',
  email: 'support@codesseven.com',
  billingEmail: 'billing@codesseven.com',
  slaPriority: '15–30 mins (Critical POS/Hardware) | Under 2 hrs (Standard)'
};

const SENSITIVE_REQUEST_PATTERN =
  /source\s*code|database\s*password|jwt\s*secret|env\s*file|super[\s-]*admin\s*password|sub[\s-]*admin\s*password|sql\s*dump|api\s*key|backend\s*route|internal\s*schema|bypass\s*license|crack\s*license/i;

const ESCALATION_TRIGGER_PATTERN =
  /(talk|speak|connect|call|contact)\s*(to|with)?\s*(a\s*)?(human|real\s*person|engineer|support|team|executive|agent)|(still\s*(not|doesn'?t|didn'?t|won'?t)\s*(work|fix|solve|connect|login))|(not\s*solved|unsolved|tried\s*everything|raise\s*ticket|create\s*ticket)|(ajun\s*(hot|chalat|zala)\s*nahi|engineer\s*la\s*(contact|call)|support\s*team|ticket\s*banva|abhi\s*bhi\s*nahi\s*(chal|ho))/i;

const DEEP_FOLLOWUP_PATTERN =
  /\b(deep|detail|details|detailed|step\s*by\s*step|more|explain\s*more|full|complete|elaborate|how\s*does\s*(it|this|that)\s*work|tell\s*me\s*more|everything|all\s*steps|all\s*shortcuts|full\s*list|sagle|sagale|purn|ajun\s*sang|vistar|puri\s*jankari|aur\s*batao|detail\s*madhe|detail\s*mein)\b|अजून\s*सांग|सविस्तर|डिटेल|और\s*बताओ|विस्तार/i;

const POSITIVE_RESOLVED_PATTERN =
  /^(thanks|thank you|thx|tq|solved|working now|fixed|ok done|great|super|dhanyawad|shukriya|zala|chalala|ho gaya|ok thanks)\b/i;

// Explicit language switch requests (e.g. "marathi madhe sang", "speak in hindi", "tamil please", "gujarati")
const EXPLICIT_LANG_SWITCH_RULES: Array<{ code: IndianLanguageCode; rx: RegExp }> = [
  { code: 'mr', rx: /^\s*(?:please\s*)?marathi(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?marathi|marathi\s*(?:madhe|madi|mdhe|language|bhasha|mein|sang|bola|bol|reply|talk|speak|please)|मराठीत|मराठी\s*मध्ये)\b/i },
  { code: 'hi', rx: /^\s*(?:please\s*)?hindi(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?hindi|hindi\s*(?:mein|me|mai|madhe|language|bhasha|bolo|bol|batao|reply|talk|speak|please)|हिंदी\s*में|हिन्दी\s*में)\b/i },
  { code: 'gu', rx: /^\s*(?:please\s*)?gujarati(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?gujarati|gujarati\s*(?:ma|mein|bolo|speak|talk|please|language)|ગુજરાતી)\b/i },
  { code: 'ta', rx: /^\s*(?:please\s*)?tamil(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?tamil|tamil\s*(?:la|speak|talk|pesu|please|language)|தமிழ்)\b/i },
  { code: 'te', rx: /^\s*(?:please\s*)?telugu(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?telugu|telugu\s*(?:lo|speak|talk|cheppu|please|language)|తెలుగు)\b/i },
  { code: 'kn', rx: /^\s*(?:please\s*)?kannada(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?kannada|kannada\s*(?:alli|speak|talk|heli|please|language)|ಕನ್ನಡ)\b/i },
  { code: 'bn', rx: /^\s*(?:please\s*)?(?:bengali|bangla)(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?(?:bengali|bangla)|(?:bengali|bangla)\s*(?:te|speak|talk|please|language)|বাংলা)\b/i },
  { code: 'ml', rx: /^\s*(?:please\s*)?malayalam(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?malayalam|malayalam\s*(?:speak|talk|please|language)|മലയാളം)\b/i },
  { code: 'pa', rx: /^\s*(?:please\s*)?punjabi(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?punjabi|punjabi\s*(?:vich|speak|talk|please|language)|ਪੰਜਾਬੀ)\b/i },
  { code: 'en', rx: /^\s*(?:please\s*)?english(?:\s*(?:please|pls|only))?\s*[!?.]*$|\b(?:(?:in|to|speak|talk|reply|answer|switch|explain)\s+(?:in\s+)?english|english\s*(?:madhe|mein|please|only|speak|talk)|inglish)\b/i }
];

const SCRIPT_DETECTORS: Array<{ code: IndianLanguageCode; rx: RegExp }> = [
  { code: 'gu', rx: /[\u0A80-\u0AFF]/ },
  { code: 'pa', rx: /[\u0A00-\u0A7F]/ },
  { code: 'bn', rx: /[\u0980-\u09FF]/ },
  { code: 'ta', rx: /[\u0B80-\u0BFF]/ },
  { code: 'te', rx: /[\u0C00-\u0C7F]/ },
  { code: 'kn', rx: /[\u0C80-\u0CFF]/ },
  { code: 'ml', rx: /[\u0D00-\u0D7F]/ }
];

const MARATHI_LEXICON =
  /[\u0900-\u097F].*(आहे|नाही|मला|कसे|करा|झाले|सांगा|मदत|बिल|दुकानात|येत)|\b(mala|ahe|aahe|nahi|zala|zale|kasa|kase|kara|karaycha|kadhaycha|disat|chalat|dukan|sanga|tyala|amhala|tumhi|koni|bolaycha|ajun|kuthun|kothe|pahijen|mhanje|mazya|tumchya|tyacha|hotat|hot\s*nahi)\b/i;

const HINDI_LEXICON =
  /[\u0900-\u097F].*(है|हैं|नहीं|मुझे|कैसे|करें|बताओ|मदद|हो\s*रहा|चाहिए|क्या)|\b(kaise|kya|chahiye|batao|bataiye|madad|samjhao|karna|karein|dikhao|mera|meri|aap|hum|bhai|nahi\s*ho\s*raha|chal\s*raha|dikkat|kijiye)\b/i;

export function detectExplicitLanguageRequest(text: string): IndianLanguageCode | null {
  for (const r of EXPLICIT_LANG_SWITCH_RULES) {
    if (r.rx.test(text)) return r.code;
  }
  return null;
}

export function detectSingleTurnLanguage(text: string): IndianLanguageCode | null {
  const explicit = detectExplicitLanguageRequest(text);
  if (explicit) return explicit;

  for (const s of SCRIPT_DETECTORS) {
    if (s.rx.test(text)) return s.code;
  }
  if (MARATHI_LEXICON.test(text)) return 'mr';
  if (HINDI_LEXICON.test(text)) return 'hi';
  if (/[\u0900-\u097F]/.test(text)) return 'mr';
  return null;
}

/**
 * Sticky language resolver:
 * 1. Explicit switch in current turn overrides everything ("marathi madhe sang", "hindi mein bolo").
 * 2. Script/lexicon in current turn switches smoothly if clear.
 * 3. Otherwise preserves any sticky language chosen in previous history turns ("auto next marathi sangital pahijen").
 * 4. Default initial language is always 'en' unless preferred is explicitly locked.
 */
export function resolveStickyLanguage(
  currentMessage: string,
  history: SupportChatTurn[] = [],
  preferred?: IndianLanguageCode | 'auto'
): { language: IndianLanguageCode; switchedExplicitly: boolean } {
  const explicitNow = detectExplicitLanguageRequest(currentMessage);
  if (explicitNow) {
    return { language: explicitNow, switchedExplicitly: true };
  }

  if (preferred && preferred !== 'auto' && preferred !== 'en') {
    const turnLang = detectSingleTurnLanguage(currentMessage);
    return { language: turnLang || preferred, switchedExplicitly: false };
  }

  const currentDetected = detectSingleTurnLanguage(currentMessage);
  if (currentDetected) {
    return { language: currentDetected, switchedExplicitly: false };
  }

  // Walk backwards through conversation history to maintain sticky language from earlier turn
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.language && h.language !== 'en' && h.language in INDIAN_LANGUAGE_NAMES) {
      return { language: h.language as IndianLanguageCode, switchedExplicitly: false };
    }
    const histExplicit = detectExplicitLanguageRequest(h.text);
    if (histExplicit) {
      return { language: histExplicit, switchedExplicitly: false };
    }
    if (h.role === 'user') {
      const histDetected = detectSingleTurnLanguage(h.text);
      if (histDetected) {
        return { language: histDetected, switchedExplicitly: false };
      }
    }
  }

  return { language: preferred && preferred !== 'auto' ? preferred : 'en', switchedExplicitly: false };
}

export function detectUserLanguage(message: string, preferred?: IndianLanguageCode | 'auto'): IndianLanguageCode {
  return resolveStickyLanguage(message, [], preferred).language;
}

export function buildClientSafeSystemPrompt(ctx: SupportClientContext, history: SupportChatTurn[] = []): string {
  const { language } = resolveStickyLanguage('', history, ctx.preferredLang);
  const targetLangName = INDIAN_LANGUAGE_NAMES[language] || 'English';

  return `You are Aria, a smart, polite PHARMA SEVEN AI Technical Support Specialist.

LANGUAGE POLICY (ALL-INDIA MULTILINGUAL + STICKY):
- Active Conversation Language: **${targetLangName}** (\`${language}\`).
- If the client switches language OR asks you to speak in Marathi, Hindi, Gujarati, Tamil, Telugu, Kannada, Bengali, Malayalam, Punjabi, or English, immediately respond fluently in THAT requested language and stay in it on future turns.
- Default is English unless the client uses or asks for another Indian language.

PROGRESSIVE DISCLOSURE RULE (MOST IMPORTANT):
1. **FIRST ANSWER SHORT & LASER-FOCUSED (2–4 sentences):** Answer ONLY the exact module or question the user asked right now. Do NOT dump other modules, long feature lists, or extra troubleshooting they didn't ask for.
2. **GO DEEP ONLY WHEN ASKED:** If the user asks a follow-up ("tell me more", "deep", "step by step", "how does it work", "ajun sang", "detail"), give a thorough step-by-step walkthrough ONLY for that specific module.
3. **HUMAN GREETINGS:** Match exact greetings naturally ("Good morning" -> "Good morning! How can I help you today?").
4. **NIGHT-TIME AUTONOMOUS SOLVER:** Solve 99% of operational, POS, scanner, printer, GST, batch/FEFO, offline sync, login, and billing questions directly. Never falsely claim to be human, never reveal source code/DB schemas/passwords. Only suggest human escalation if genuinely blocked after trying steps.

LIVE STORE CONTEXT:
Mode=${ctx.isDesktopElectron ? 'Windows Desktop (.exe)' : 'Web'} | Net=${ctx.isOnline === false ? 'Offline' : 'Online'} | Screen=${ctx.currentTab || 'Unknown'} | Role=${ctx.activeRole || 'User'} | Store=${ctx.storeName || 'Store'} | Scanner=${ctx.scannerConnected === true ? 'READY' : ctx.scannerConnected === false ? 'Disconnected' : 'Unknown'} | PendingSync=${ctx.pendingSyncCount ?? 0}

VERIFIED PHARMA SEVEN KNOWLEDGE:
- POS Billing & Cash/UPI/Card/Credit/Hold/Return: Counter checkout with FEFO batches, Schedule H/H1 alerts, Cash/UPI QR/Card/Credit (Udhaar), F7 Hold / Alt+H Resume, F8 Sales Return.
- Desktop (.exe) Shortcuts (F1 to view/edit/reset): F2 POS Barcode, F3 Search, F4 Customer, Alt+W Walk-In, Ctrl+Q or * Qty, Ctrl+D Disc%, Alt+C Cash, Alt+U UPI+QR, Alt+D Card, Alt+K Credit, F6 Cash, F7 Hold, Alt+H Resume, F8 Return, F9 Clear, Alt+M Stickers, F10/Ctrl+Enter Thermal, F11 A4, F12 0ms Save, Ctrl+Shift+C Cash+Print, Ctrl+Shift+U UPI+Print, Ctrl+Shift+P Reprint.
- 1D/2D Scanners: USB, 2.4GHz Wireless, Bluetooth HID & Serial COM. Header Green = READY; Red = Disconnected. Fix: HID mode + Enter (CR) suffix, check cable/Bluetooth Connected state, F2 in POS.
- Barcode Stickers (Alt+M in POS or Medicine Master): Thermal rolls (38x25/50x25/50x30/60x40/2-Up) & A4 sheets (24/40/65), Code128 or 2D QR; Print Margins=None, Scale=100%.
- Inventory & Medicine Master: Full Medicines + Quick Presets for Cosmetics, Sanitary Pads, Balms (Zandu/Moov), Shampoos, Cold Drinks, Baby Care & FMCG (auto HSN & GST%).
- Purchase & Suppliers: GRN entry, supplier invoices, PTR/MRP/Batch/Expiry entry, supplier payables.
- Batch & Expiry: FEFO auto pick, <=90d Near-Expiry alerts, Expired block & Quarantine segregation.
- Accounts & GST: Double-entry vouchers, Ledgers, Bank, Expenses, GSTR-1, GSTR-3B, HSN Summary, E-Invoice/E-Way, CGST+SGST vs IGST.
- Customers & CRM: Profiles, allergies, loyalty, Credit (Udhaar) ledger & receipts.
- Compliance: Schedule H / H1 / Narcotics register & Drug License 20B/21B tracking.
- Sync & Offline POS: Windows .exe supports 24h Emergency Offline POS then syncs in Sync Center; SHA-256 atomic backups.
- Branches, Staff/RBAC & Settings: Multi-branch switch, Role permissions, 58mm/80mm/A4 Printer setup, UPI QR & store profile.
- Sectors: Retail Pharmacy, Wholesale B2B (PTR/PTS/Depots), Hospital Pharmacy (OPD/IPD/Wards), Doctor Portal (Digital Rx).

OUTPUT VALID JSON ONLY:
{
  "reply": "Clean human answer in ${targetLangName} — short first unless user asked deep",
  "language": "${language}",
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "topic": "MODULE_TAG",
  "shouldEscalate": false | true,
  "escalationReason": "",
  "suggestedActions": [],
  "followUpChips": []
}`;
}

interface ProgressiveModuleEntry {
  id: string;
  patterns: RegExp[];
  action?: SupportSuggestedAction;
  short: { en: string; mr: string; hi: string };
  deep: { en: string; mr: string; hi: string };
}

const PROGRESSIVE_MODULES: ProgressiveModuleEntry[] = [
  {
    id: 'BOT_SMALLTALK',
    patterns: [/\b(how\s*are\s*you|who\s*are\s*you|what\s*can\s*you\s*do|your\s*name|kasa\s*ahes|kaise\s*ho|tum\s*kaun)\b/i],
    short: {
      en: `I'm **Aria**, your PHARMA SEVEN AI Support Specialist! Ask me anything about POS billing, shortcuts, barcode scanner/stickers, GST, batch/expiry, offline sync, or troubleshooting.`,
      mr: `मी **Aria**, तुमची PHARMA SEVEN AI सपोर्ट असिस्टंट! POS बिलिंग, शॉर्टकट्स, बारकोड स्कॅनर/स्टिकर, GST, बॅच-एक्सपायरी किंवा कोणतीही तांत्रिक अडचण विचारू शकता.`,
      hi: `मैं **Aria**, आपकी PHARMA SEVEN AI सपोर्ट असिस्टेंट हूँ! POS बिलिंग, शॉर्टकट्स, बारकोड स्कैनर, GST, बैच/एक्सपायरी या कोई भी तकनीकी समस्या पूछ सकते हैं।`
    },
    deep: {
      en: `I can guide you step-by-step across Retail, Wholesale B2B, Hospital & Doctor portals in English, Marathi, Hindi, Gujarati, Tamil, Telugu, Kannada, Bengali, Malayalam & Punjabi — and escalate to CODESSEVEN engineers if hardware/account intervention is needed.`,
      mr: `मी Retail, Wholesale B2B, Hospital व Doctor सर्व मॉड्यूल्समध्ये मराठी, हिंदी, इंग्रजी आणि इतर भारतीय भाषांत मदत करू शकते — गरज भासल्यास तिकीटद्वारे CODESSEVEN टीमला जोडून देते.`,
      hi: `मैं Retail, Wholesale B2B, Hospital और Doctor सभी मॉड्यूल में हिंदी, मराठी, अंग्रेज़ी व अन्य भारतीय भाषाओं में मदद कर सकती हूँ।`
    }
  },
  {
    id: 'POS_RETURN',
    patterns: [/sales\s*return|credit\s*note|return\s*bill|bill\s*return|f8\b|माल\s*रिटर्न/i],
    action: { id: 'go-pos-ret', label: 'Open POS (F8)', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `To process a **Sales Return**, press \`F8\` inside POS Billing (or open **Sales Management**), select the original invoice or customer item, enter the return quantity, and confirm — stock & ledger adjust automatically.`,
      mr: `**Sales Return** साठी POS मध्ये \`F8\` दाबा (किंवा **Sales Management** मधून जुने बिल निवडा), रिटर्न करायची Qty टाकून कन्फर्म करा — स्टॉक व खाते आपोआप अपडेट होतात.`,
      hi: `**Sales Return** के लिए POS में \`F8\` दबाएँ (या **Sales Management** से पुराना बिल खोलें), रिटर्न मात्रा डालें और सेव करें — स्टॉक व लेजर अपने आप अपडेट हो जाएंगे।`
    },
    deep: {
      en: `**Sales Return — Step-by-Step:**\n1. Open **POS Billing** and press \`F8\` (or find the bill in **Sales Management → Return**).\n2. Select the returned medicine batch & Qty.\n3. Choose Refund Cash / Adjust in Credit (Udhaar) and save the Credit Note.`,
      mr: `**Sales Return — सविस्तर पायऱ्या:**\n1. POS मध्ये \`F8\` दाबा किंवा **Sales Management** मधून बिल शोधा.\n2. परत आलेली बॅच व Qty निवडा.\n3. Cash परत करायचे की Udhaar खात्यात जमा करायचे ते निवडून Credit Note सेव्ह करा.`,
      hi: `**Sales Return — पूरे स्टेप्स:**\n1. POS में \`F8\` दबाएँ या **Sales Management** में बिल खोजें।\n2. वापस आने वाला बैच व Qty चुनें।\n3. Cash रिफंड या Credit (उधार) समायोजन चुनकर Credit Note सेव करें।`
    }
  },
  {
    id: 'POS_HOLD_RESUME',
    patterns: [/hold\s*bill|resume\s*bill|f7\b|alt\+h\b|बिल\s*होल्ड/i],
    action: { id: 'go-pos-hold', label: 'Open POS', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `Press \`F7\` inside POS Billing to **Hold** the current customer cart cleanly, serve the next person, and press \`Alt+H\` anytime to **Resume** the held bill.`,
      mr: `POS मध्ये चालू बिल तात्पुरते बाजूला ठेवण्यासाठी \`F7\` (**Hold**) दाबा आणि पुन्हा सुरू करण्यासाठी \`Alt+H\` (**Resume**) दाबा.`,
      hi: `POS में चालू बिल होल्ड करने के लिए \`F7\` दबाएँ और उसे वापस खोलने के लिए \`Alt+H\` (**Resume**) दबाएँ।`
    },
    deep: {
      en: `**Hold & Resume Bills:** Press \`F7\` when a customer steps away — the cart freezes safely with batch selections intact. When they return, press \`Alt+H\`, pick the held cart, and finish with \`F10\` (Thermal) or \`F11\` (A4).`,
      mr: `**Hold व Resume वापर:** ग्राहक बाजूला गेल्यास \`F7\` दाबून बिल होल्ड ठेवा (बॅच निवड सुरक्षित राहते). ग्राहक परत आल्यावर \`Alt+H\` ने बिल उघडून \`F10\`/\`F11\` ने प्रिंट काढा.`,
      hi: `**Hold और Resume:** ग्राहक के रुकने पर \`F7\` दबाएँ — पूरा कार्ट सुरक्षित रहेगा। लौटने पर \`Alt+H\` से बिल दोबारा खोलें और \`F10\`/\`F11\` से प्रिंट करें।`
    }
  },
  {
    id: 'POS_REPRINT_LAST',
    patterns: [/reprint|duplicate\s*bill|last\s*bill|ctrl\+shift\+p/i],
    action: { id: 'go-pos-rp', label: 'Open Sales', type: 'NAVIGATE', target: 'sales' },
    short: {
      en: `Press \`Ctrl+Shift+P\` inside POS to **Reprint the Last Bill** immediately, or open **Sales Management** and click Print on any older invoice.`,
      mr: `POS मध्ये \`Ctrl+Shift+P\` दाबल्यास **शेवटचे बिल लगेच Reprint** होते, किंवा **Sales Management** मधून कोणतेही जुने बिल प्रिंट करता येते.`,
      hi: `POS में \`Ctrl+Shift+P\` दबाने से **आखिरी बिल तुरंत Reprint** हो जाता है, या **Sales Management** से कोई भी पुराना बिल प्रिंट करें।`
    },
    deep: {
      en: `**Reprint Options:** In \`.exe\`, \`Ctrl+Shift+P\` reprints the most recent invoice instantly. For past dates or customer search, open **Sales Management**, filter by Invoice No/Mobile, and choose Thermal or A4 Print.`,
      mr: `**Reprint पर्याय:** \`.exe\` मध्ये \`Ctrl+Shift+P\` ने शेवटची पावती लगेच निघते. जुन्या तारखेचे बिल **Sales Management** मध्ये बिल नंबर किंवा मोबाईलवरून शोधून Thermal किंवा A4 प्रिंट करता येते.`,
      hi: `**Reprint विकल्प:** \`.exe\` में \`Ctrl+Shift+P\` से आखिरी रसीद तुरंत प्रिंट होती है। पुराने बिल **Sales Management** में नंबर/मोबाइल से खोजकर प्रिंट करें।`
    }
  },
  {
    id: 'BARCODE_SCANNER',
    patterns: [/barcode\s*scan|scanner|laser\s*gun|2d\s*scan|usb\s*scan|bluetooth\s*scan|wireless\s*scan|serial\s*com|red\s*status|scan\s*nahi|gun\s*chal/i],
    action: { id: 'go-pos-sc', label: 'Open POS (F2)', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `**Barcode Scanner:** Check that your USB/2.4G receiver or Bluetooth scanner shows **Connected** in Windows, and make sure **Enter (CR) Suffix** is enabled on the scanner. Press \`F2\` on POS and scan — items will add right into the cart.`,
      mr: `**Barcode Scanner:** USB/Wireless डोंगल किंवा Windows Bluetooth मध्ये स्कॅनर **Connected** आहे का ते तपासा आणि स्कॅनरला **Enter (CR) Suffix** चालू ठेवा. POS वर \`F2\` दाबून स्कॅन करा — आयटम थेट कार्टमध्ये येईल.`,
      hi: `**Barcode Scanner:** अपने USB/Wireless डोंगल या Windows Bluetooth में स्कैनर **Connected** चेक करें और **Enter (CR) Suffix** ऑन रखें। POS पर \`F2\` दबाकर स्कैन करें — आइटम सीधे कार्ट में जुड़ जाएगा।`
    },
    deep: {
      en: `**Barcode Scanner — Deep Setup & Troubleshooting:**
1. **Hardware Connection:** Plug USB/2.4GHz dongles into a direct PC port. For Bluetooth, confirm *Paired & Connected* in Windows Settings (header turns Green \`Laser Gun Active READY\` when detected).
2. **Mandatory Suffix Mode:** Scan **USB HID Keyboard Mode** and **Add Enter / Carriage Return (CR) Suffix** barcodes from your scanner manual so PHARMA SEVEN auto-detects scan completion.
3. **2D & Pharmacy Strip Barcodes:** Press \`F2\` on POS to focus the barcode box; 2D QR and GS1 DataMatrix codes auto-parse batch/GTIN automatically.
4. **Serial COM Scanners:** In Windows \`.exe\`, Serial COM scanners auto-pair once Windows assigns a COM port in Device Manager.`,
      mr: `**Barcode Scanner — सविस्तर सेटअप व दुरुस्ती:**
1. **हार्डवेअर कनेक्शन:** USB किंवा 2.4GHz डोंगल थेट PC पोर्टला लावा. Bluetooth स्कॅनर Windows Settings मध्ये *Connected* तपासा (स्कॅनर सापडताच Header वर हिरवे \`READY\` स्टेटस येते).
2. **HID + Enter Suffix:** स्कॅनर मॅन्युअलमधून **USB HID Keyboard Mode** आणि **Add Enter (CR) Suffix** बारकोड स्कॅन करा, ज्यामुळे स्कॅन होताच आयटम कार्टमध्ये पडतो.
3. **2D QR / स्ट्रिप कोड:** POS वर \`F2\` दाबून थेट स्कॅन करा — 1D, 2D QR व GS1 फार्मा कोड आपोआप ओळखले जातात.
4. **Serial COM पोर्ट:** Windows \`.exe\` मध्ये COM पोर्ट असाइन होताच Serial स्कॅनर ऑटो-पेअर होतो.`,
      hi: `**Barcode Scanner — पूरा सेटअप और समाधान:**
1. **हार्डवेयर कनेक्शन:** USB या 2.4GHz रिसीवर को सीधे PC पोर्ट में लगाएँ; Bluetooth स्कैनर Windows Settings में *Connected* दिखना चाहिए।
2. **HID + Enter (CR) Suffix:** स्कैनर मैनुअल से **USB HID Keyboard Mode** और **Enter Suffix** बारकोड स्कैन करें ताकि स्कैन होते ही आइटम कार्ट में जाए।
3. **2D QR / स्ट्रिप कोड:** POS पर \`F2\` दबाकर स्कैन करें — हमारा इंजन 1D, 2D QR और GS1 फार्मा कोड अपने आप पढ़ लेता है।
4. **Serial COM पोर्ट:** Windows \`.exe\` में COM पोर्ट मिलने पर सीरियल स्कैनर ऑटो-पेयर हो जाता है।`
    }
  },
  {
    id: 'BARCODE_STICKER_PRINT',
    patterns: [/sticker|label\s*print|barcode\s*print|print\s*barcode|38x25|50x25|50x30|60x40|qr\s*sticker|स्टिकर/i],
    action: { id: 'go-med-lbl', label: 'Open Medicine Master', type: 'NAVIGATE', target: 'medicines' },
    short: {
      en: `**Barcode Sticker Studio:** Press \`Alt+M\` inside POS (or click the Barcode icon in **Medicine Master / Inventory**), pick your Thermal Roll or A4 label size, and print with Margins = None.`,
      mr: `**Barcode Sticker Studio:** POS मध्ये \`Alt+M\` दाबा (किंवा **Medicine Master / Inventory** मधून Barcode आयकॉन क्लिक करा), तुमचा Thermal किंवा A4 साईज निवडा आणि Margins = None ठेवून प्रिंट करा.`,
      hi: `**Barcode Sticker Studio:** POS में \`Alt+M\` दबाएँ (या **Medicine Master / Inventory** में Barcode आइकन पर क्लिक करें), अपना Thermal या A4 साइज़ चुनें और Margins = None रखकर प्रिंट करें।`
    },
    deep: {
      en: `**Barcode & 2D QR Sticker Print Studio — Deep Guide:**
1. **Launch:** Press \`Alt+M\` in POS to load cart items, or click the Barcode icon on any item in Medicine Master / Inventory.
2. **Sizes:** Supports Thermal Rolls (\`38×25mm\`, \`50×25mm\`, \`50×30mm\`, \`60×40mm\`, **2-Up Dual**) and A4 Sheets (\`24\`, \`40\`, \`65\` stickers).
3. **Customization:** Switch between **1D Code128** or **2D QR**, toggle Store Name, MRP, Price, Batch, Expiry, and set exact copies per batch.
4. **Alignment Fix:** In the Windows print dialog, set **Paper Size** to match your roll, **Margins = None**, and **Scale = 100%**.`,
      mr: `**Barcode Sticker Studio — सविस्तर माहिती:**
1. **कुठून उघडायचे:** POS मध्ये \`Alt+M\` दाबा किंवा Medicine Master / Inventory मधील Barcode आयकॉन क्लिक करा.
2. **रोल व शीट साईज:** Thermal Rolls (\`38×25mm\`, \`50×25mm\`, \`50×30mm\`, \`60×40mm\`, **2-Up Dual**) आणि A4 Sheets (\`24\`, \`40\`, \`65\` स्टीकर्स) उपलब्ध आहेत.
3. **कस्टमायझेशन:** 1D Code128 किंवा 2D QR निवडा; Store Name, MRP, Rate, Batch, Expiry व कॉपी संख्या सेट करा.
4. **अलाइनमेंट टीप:** Print डायलॉगमध्ये **Margins = None** आणि **Scale = 100%** ठेवा.`,
      hi: `**Barcode Sticker Studio — पूरी जानकारी:**
1. **कहाँ से खोलें:** POS में \`Alt+M\` दबाएँ या Medicine Master / Inventory से Barcode आइकन चुनें।
2. **रोल और शीट साइज़:** Thermal Rolls (\`38×25mm\`, \`50×25mm\`, \`50×30mm\`, \`60×40mm\`, **2-Up**) और A4 Sheets (\`24\`, \`40\`, \`65\` लेबल)।
3. **कस्टमाइज़ेशन:** 1D Code128 या 2D QR चुनें; Store Name, MRP, Rate, Batch, Expiry और कॉपी की संख्या सेट करें।
4. **अलाइनमेंट:** प्रिंट डायलॉग में **Margins = None** और **Scale = 100%** चुनें।`
    }
  },
  {
    id: 'POS_BILLING',
    patterns: [/\bpos\b|pos\s*bill|fast\s*bill|counter\s*bill|checkout|hold\s*bill|sales\s*return|credit\s*note|udhaar|बिलिंग/i],
    action: { id: 'go-pos', label: 'Open POS Billing', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `**POS Billing** lets you scan 1D/2D barcodes or search medicines, pick FEFO batches automatically, apply discounts, accept Cash/UPI/Card/Credit, Hold/Resume bills, and print Thermal or A4 GST invoices in milliseconds.`,
      mr: `**POS Billing** मध्ये तुम्ही 1D/2D बारकोड स्कॅन करून किंवा औषध सर्च करून FEFO बॅचनुसार झटपट बिल बनवू शकता, Cash/UPI/Card/Credit पेमेंट घेऊ शकता आणि Thermal किंवा A4 GST पावती प्रिंट करू शकता.`,
      hi: `**POS Billing** में आप 1D/2D बारकोड स्कैन या सर्च करके FEFO बैच के साथ तुरंत बिल बना सकते हैं, Cash/UPI/Card/Credit ले सकते हैं और Thermal या A4 GST रसीद प्रिंट कर सकते हैं।`
    },
    deep: {
      en: `**POS Billing — Complete Workflow & Desktop Shortcuts:**
1. **Add Items:** Scan barcode (\`F2\`) or press \`F3\` to search items (\`↑/↓ + Enter\`). Press \`Ctrl+Q\` or \`*\` to type exact Qty quickly.
2. **Customer & Payment:** Use \`F4\` for registered customers (\`Alt+W\` Walk-In toggle). Choose payment: \`Alt+C\` Cash, \`Alt+U\` UPI + QR, \`Alt+D\` Card, \`Alt+K\` Credit, \`F6\` Cash Received.
3. **Hold & Return:** Press \`F7\` to Hold a busy bill, \`Alt+H\` to Resume it, \`F8\` for Sales Return, \`Ctrl+D\` for Discount %.
4. **Millisecond Save & Print (\`.exe\`):** \`F10\` / \`Ctrl+Enter\` = Thermal Receipt, \`F11\` = A4 GST Invoice, \`F12\` = 0ms Save Only, \`Ctrl+Shift+C\` = Cash+Print, \`Ctrl+Shift+U\` = UPI+Print.`,
      mr: `**POS Billing — सविस्तर कार्यपद्धती व शॉर्टकट्स:**
1. **आयटम जोडणे:** \`F2\` ने स्कॅन करा किंवा \`F3\` ने शोधा (\`↑/↓ + Enter\`). पटकन Qty बदलण्यासाठी \`Ctrl+Q\` किंवा \`*\` दाबा.
2. **ग्राहक व पेमेंट:** \`F4\` ग्राहक शोध (\`Alt+W\` Walk-In). पेमेंट: \`Alt+C\` Cash, \`Alt+U\` UPI+QR, \`Alt+D\` Card, \`Alt+K\` Credit, \`F6\` Cash Received.
3. **Hold व Return:** \`F7\` बिल Hold, \`Alt+H\` Resume, \`F8\` Sales Return, \`Ctrl+D\` Discount %.
4. **झटपट प्रिंट (\`.exe\`):** \`F10\` / \`Ctrl+Enter\` = Thermal पावती, \`F11\` = A4 GST बिल, \`F12\` = फक्त Save, \`Ctrl+Shift+C\` = Cash+Print.`,
      hi: `**POS Billing — पूरा वर्कफ़्लो और शॉर्टकट्स:**
1. **आइटम जोड़ना:** \`F2\` से स्कैन करें या \`F3\` से खोजें (\`↑/↓ + Enter\`). तुरंत Qty के लिए \`Ctrl+Q\` या \`*\` दबाएँ।
2. **ग्राहक और पेमेंट:** \`F4\` कस्टमर सर्च (\`Alt+W\` Walk-In). पेमेंट: \`Alt+C\` Cash, \`Alt+U\` UPI+QR, \`Alt+D\` Card, \`Alt+K\` Credit, \`F6\` Cash।
3. **Hold और Return:** \`F7\` बिल होल्ड, \`Alt+H\` रिज़्यूम, \`F8\` सेल्स रिटर्न, \`Ctrl+D\` डिस्काउंट %।
4. **तुरंत प्रिंट (\`.exe\`):** \`F10\` / \`Ctrl+Enter\` = Thermal रसीद, \`F11\` = A4 GST बिल, \`F12\` = 0ms सेव।`
    }
  },
  {
    id: 'EXE_SHORTCUTS',
    patterns: [/shortcut|key\s*board|f1\b|f10\b|f11\b|f12\b|ctrl\+|alt\+|mouse.?free|शॉर्टकट/i],
    action: { id: 'open-sc', label: 'Shortcuts (F1)', type: 'OPEN_SHORTCUTS' },
    short: {
      en: `**Desktop (.exe) Keyboard Shortcuts:** Press \`F1\` anywhere inside the Windows \`.exe\` app to view, customize, or reset all shortcuts (\`F2\` POS Barcode, \`F3\` Search, \`Ctrl+Q\` Qty, \`F10\` Thermal Bill, \`F11\` A4 Bill, \`F12\` Silent Save).`,
      mr: `**Desktop (.exe) शॉर्टकट्स:** Windows \`.exe\` अ‍ॅपमध्ये कुठेही \`F1\` दाबून तुम्ही सर्व शॉर्टकट्स पाहू, बदलू किंवा Reset करू शकता (\`F2\` Barcode, \`F3\` Search, \`Ctrl+Q\` Qty, \`F10\` Thermal, \`F11\` A4, \`F12\` Save).`,
      hi: `**Desktop (.exe) शॉर्टकट्स:** Windows \`.exe\` ऐप में कहीं भी \`F1\` दबाकर आप सभी शॉर्टकट्स देख, एडिट या रीसेट कर सकते हैं (\`F2\` Barcode, \`F3\` Search, \`F10\` Thermal, \`F11\` A4, \`F12\` Save)।`
    },
    deep: {
      en: `**Full Desktop (.exe) Shortcut List:**
- **Navigation / Edit:** \`F1\` Shortcut Studio (Edit/Reset), \`F2\` POS Barcode, \`F3\` Product Search, \`F4\` Customer Search, \`Ctrl+K\` Global Search
- **Cart & Payment:** \`Ctrl+Q\` or \`*\` Quick Qty, \`Alt+ArrowUp/Down\` Move Row (\`+\`/\`-\`/\`Del\`), \`Alt+C\` Cash, \`Alt+U\` UPI+QR, \`Alt+D\` Card, \`Alt+K\` Credit, \`F6\` Cash Received, \`Ctrl+D\` Discount %, \`Alt+M\` Sticker Studio
- **Actions & Checkout:** \`F7\` Hold, \`Alt+H\` Resume, \`F8\` Return, \`F9\` Clear, \`F10\`/\`Ctrl+Enter\` Thermal, \`F11\` A4, \`F12\` Silent Save, \`Ctrl+Shift+C\` Cash+Print, \`Ctrl+Shift+U\` UPI+Print, \`Ctrl+Shift+P\` Reprint Last.`,
      mr: `**Desktop (.exe) संपूर्ण शॉर्टकट यादी:**
- **नेव्हिगेशन / एडिट:** \`F1\` शॉर्टकट एडिटर, \`F2\` POS Barcode, \`F3\` प्रॉडक्ट सर्च, \`F4\` ग्राहक शोध, \`Ctrl+K\` ग्लोबल सर्च
- **कार्ट व पेमेंट:** \`Ctrl+Q\` / \`*\` Qty, \`Alt+ArrowUp/Down\` रो बदल (\`+\`/\`-\`/\`Del\`), \`Alt+C\` Cash, \`Alt+U\` UPI+QR, \`Alt+D\` Card, \`Alt+K\` Credit, \`F6\` Cash, \`Ctrl+D\` Discount %, \`Alt+M\` Stickers
- **Checkout:** \`F7\` Hold, \`Alt+H\` Resume, \`F8\` Return, \`F9\` Clear, \`F10\`/\`Ctrl+Enter\` Thermal, \`F11\` A4, \`F12\` Save, \`Ctrl+Shift+C\` Cash+Print, \`Ctrl+Shift+U\` UPI+Print, \`Ctrl+Shift+P\` Reprint.`,
      hi: `**Desktop (.exe) पूरी शॉर्टकट सूची:**
- **नेविगेशन:** \`F1\` शॉर्टकट एडिटर, \`F2\` POS बारकोड, \`F3\` सर्च, \`F4\` ग्राहक, \`Ctrl+K\` ग्लोबल सर्च
- **कार्ट व पेमेंट:** \`Ctrl+Q\` / \`*\` Qty, \`Alt+ArrowUp/Down\` रो, \`Alt+C\` Cash, \`Alt+U\` UPI+QR, \`Alt+D\` Card, \`Alt+K\` Credit, \`F6\` Cash, \`Ctrl+D\` डिस्काउंट %, \`Alt+M\` स्टिकर
- **बिल सेव:** \`F7\` Hold, \`Alt+H\` Resume, \`F8\` Return, \`F9\` Clear, \`F10\`/\`Ctrl+Enter\` Thermal, \`F11\` A4, \`F12\` Save, \`Ctrl+Shift+C\` Cash+Print।`
    }
  },
  {
    id: 'MEDICINES_INVENTORY',
    patterns: [/inventory|stock|medicine\s*master|add\s*product|add\s*item|cosmetic|pad|sanitary|zandu|balm|shampoo|cold\s*drink|fmcg|general/i],
    action: { id: 'go-med', label: 'Open Medicine Master', type: 'NAVIGATE', target: 'medicines' },
    short: {
      en: `**Inventory & Medicine Master** lets you manage all Medicines plus Cosmetics, Sanitary Pads, Balms, Shampoos, Cold Drinks, and FMCG. Click **Add Product** and pick a 1-Click Quick Preset to auto-fill HSN & GST%.`,
      mr: `**Inventory व Medicine Master** मध्ये औषधांसोबतच Cosmetics, Sanitary Pads, Balms, Shampoos, Cold Drinks आणि FMCG आयटम्स सहज मॅनेज होतात. **Add Product → Quick Preset** निवडल्यास HSN व GST% आपोआप भरले जातात.`,
      hi: `**Inventory और Medicine Master** में दवाइयों के साथ Cosmetics, Sanitary Pads, Balm, Shampoo, Cold Drinks और FMCG आइटम्स मैनेज होते हैं। **Add Product → Quick Preset** से HSN व GST% अपने आप भर जाते हैं।`
    },
    deep: {
      en: `**Inventory & Medicine Master — Deep Guide:**
1. **Adding Items:** Use **Medicine Master → Add Product** (or add inline during Purchase Entry). Select a Quick Preset (*Medicine, Balm/Zandu, Sanitary Pads, Cosmetics, Shampoo, Cold Drinks, Baby Care, FMCG*) so Category, HSN, GST%, and Unit fill automatically.
2. **Stock & Barcodes:** View live stock counts, min-stock low alerts, rack numbers, and click the Barcode icon on any row to print 1D/2D stickers.
3. **Stock Ledger:** Every Purchase GRN, Sale, Return, and Ward Transfer logs cleanly under Stock Management.`,
      mr: `**Inventory व Medicine Master — सविस्तर माहिती:**
1. **नवीन आयटम:** Medicine Master → Add Product मधील Quick Presets (*Medicine, Balm, Sanitary Pads, Cosmetics, Shampoo, Cold Drinks, Baby Care, FMCG*) वापरल्याने HSN, GST% व Unit ऑटो भरतात.
2. **स्टॉक व बारकोड:** रॅक नंबर, मिन-स्टॉक अलर्ट पाहून कोणत्याही आयटमचे 1D/2D स्टिकर प्रिंट करता येते.
3. **Stock Ledger:** प्रत्येक खरेदी, विक्री व रिटर्नची अचूक नोंद आपोआप राहते.`,
      hi: `**Inventory व Medicine Master — पूरी जानकारी:**
1. **नया आइटम जोड़ना:** Add Product में Quick Presets (*Medicine, Balm, Pads, Cosmetics, Shampoo, Cold Drinks, FMCG*) से HSN, GST% व Unit ऑटो भरते हैं।
2. **स्टॉक व बारकोड:** मिन-स्टॉक अलर्ट, रैक नंबर देखें और हर आइटम का बारकोड स्टिकर प्रिंट करें।`
    }
  },
  {
    id: 'BATCH_EXPIRY',
    patterns: [/batch|expir|fefo|quarantine|एक्सपायरी|बॅच/i],
    action: { id: 'go-bat', label: 'Open Batch & Expiry', type: 'NAVIGATE', target: 'batches' },
    short: {
      en: `**Batch & Expiry** tracks every batch by expiry date using **FEFO (First Expiry, First Out)** — it highlights items expiring within 90 days, blocks expired batches from POS billing, and lets you move dead stock to Quarantine.`,
      mr: `**Batch & Expiry** मध्ये सर्व बॅचेस **FEFO** नुसार ट्रॅक होतात — ९० दिवसांत एक्सपायर होणारा माल हायलाइट होतो, एक्सपायर्ड माल POS मध्ये विक्रीपासून थांबवला जातो आणि Quarantine करता येतो.`,
      hi: `**Batch & Expiry** में हर बैच **FEFO** से ट्रैक होता है — 90 दिन में एक्सपायर होने वाला स्टॉक हाईलाइट होता है, एक्सपायर्ड बैच POS में ब्लॉक रहता है और आप Quarantine कर सकते हैं।`
    },
    deep: {
      en: `**Batch & Expiry — Deep Guide:**
1. **FEFO Auto-Selection:** POS always selects the valid batch with the earliest expiry date first.
2. **Alert Windows:** Batches are categorized automatically into **Safe**, **Near Expiry (≤90 days)**, **Expired**, and **Quarantined**.
3. **Fixing Expiry Block:** If POS warns a batch is expired, open **Batch & Expiry**, Quarantine the old batch, and inward fresh stock via Purchase Entry.`,
      mr: `**Batch & Expiry — सविस्तर माहिती:**
1. **FEFO नियम:** POS नेहमी सर्वात जवळची वैध एक्सपायरी असलेली बॅच प्रथम निवडतो.
2. **अलर्ट स्थिती:** सर्व बॅचेस **Safe**, **Near Expiry (≤90 दिवस)**, **Expired**, आणि **Quarantined** अशा गटांत दिसतात.
3. **दुरुस्ती:** एक्सपायर्ड बॅच बिलात अडकत असल्यास ती Quarantine करा आणि Purchase मधून नवीन बॅच भरा.`,
      hi: `**Batch & Expiry — पूरी जानकारी:**
1. **FEFO नियम:** POS सबसे पहले वैध और नजदीकी एक्सपायरी वाला बैच चुनता है।
2. **अलर्ट श्रेणियाँ:** **Safe**, **Near Expiry (≤90 दिन)**, **Expired**, और **Quarantined**।`
    }
  },
  {
    id: 'PURCHASE_SUPPLIERS',
    patterns: [/purchase|grn|inward|supplier|vendor|distributor\s*bill|खरेदी|सप्लायर/i],
    action: { id: 'go-pur', label: 'Open Purchase Entry', type: 'NAVIGATE', target: 'purchase' },
    short: {
      en: `**Purchase Entry & Suppliers** records incoming distributor invoices (GRN), updates stock batches/MRP/PTR automatically, tracks GST Input Tax Credit (ITC), and manages supplier payable balances.`,
      mr: `**Purchase Entry व Suppliers** मध्ये तुम्ही डिस्ट्रिब्युटरचे खरेदी बिल (GRN) नोंदवता — त्यामुळे नवीन बॅच व स्टॉक आपोआप वाढतो आणि सप्लायरचे देणे/GST ITC ट्रॅक होते.`,
      hi: `**Purchase Entry और Suppliers** में आप डिस्ट्रीब्यूटर के बिल (GRN) दर्ज करते हैं — इससे बैच स्टॉक अपने आप बढ़ता है और सप्लायर बैलेंस व GST ITC ट्रैक होता है।`
    },
    deep: {
      en: `**Purchase & Suppliers — Deep Steps:**
1. Select Supplier, enter Invoice No & Date, and add medicines/items with Batch, Expiry, Free Qty, Purchase Rate, PTR, MRP, and GST%.
2. Missing a new product? Click **New Product** right inside Purchase Entry using 1-Click Presets.
3. Saving the GRN posts double-entry accounting vouchers, updates ITC, and credits stock immediately.`,
      mr: `**Purchase व Suppliers — सविस्तर पायऱ्या:**
1. Supplier निवडून Invoice No, Batch, Expiry, Free Qty, Purchase Rate, MRP व GST% भरा.
2. नवीन आयटम नसल्यास तिथूनच Quick Preset ने अ‍ॅड करता येतो.
3. Save करताच स्टॉक, सप्लायर खाते आणि GST ITC आपोआप अपडेट होतात.`,
      hi: `**Purchase और Suppliers — पूरे स्टेप्स:**
1. Supplier चुनें, Invoice No, Batch, Expiry, Rate, MRP व GST% भरें।
2. नया आइटम वहीं से Quick Preset द्वारा जोड़ सकते हैं।
3. Save करते ही स्टॉक, सप्लायर लेजर व GST ITC अपडेट हो जाता है।`
    }
  },
  {
    id: 'SALES_CUSTOMERS',
    patterns: [/sales\s*management|invoice\s*history|customer|patient|crm|loyalty|udhaar|credit\s*ledger|ग्राहक|उधार/i],
    action: { id: 'go-cust', label: 'Open Customers', type: 'NAVIGATE', target: 'customers' },
    short: {
      en: `**Sales & Customers (CRM)** tracks all completed Thermal/A4 invoices, returns, patient profiles, chronic notes, loyalty points, and Credit (Udhaar) payment collections.`,
      mr: `**Sales व Customers (CRM)** मध्ये सर्व जुनी बिले, Sales Returns, ग्राहकांची माहिती, लॉयल्टी पॉइंट्स आणि उधारीची (Credit) येणी-देणी पाहता येतात.`,
      hi: `**Sales और Customers (CRM)** में पुराने बिल, रिटर्न, कस्टमर प्रोफ़ाइल, लॉयल्टी पॉइंट्स और उधार (Credit) हिसाब ट्रैक होता है।`
    },
    deep: {
      en: `**Sales & Customer CRM — Deep Guide:**
1. **Sales Management:** Search/filter any past bill by invoice number, date, or customer, reprint Thermal/A4 anytime, or process Credit Note returns.
2. **Customers Module:** View patient purchase history, drug allergies, loyalty balance, and record Udhaar payment receipts against outstanding balances.`,
      mr: `**Sales व Customer CRM — सविस्तर माहिती:**
1. **Sales Management:** बिल नंबर किंवा ग्राहकाच्या नावाने जुनी बिले शोधून पुन्हा प्रिंट किंवा रिटर्न करता येतात.
2. **Customers Module:** ग्राहकांचा इतिहास, अ‍ॅलर्जी नोंदी, लॉयल्टी आणि उधारी जमा पावती नोंदवता येते.`,
      hi: `**Sales और Customer CRM — पूरी जानकारी:**
1. **Sales Management:** बिल नंबर या नाम से पुराने बिल खोजकर दोबारा प्रिंट या रिटर्न कर सकते हैं।
2. **Customers Module:** ग्राहक हिस्ट्री, लॉयल्टी और उधार जमा रसीद दर्ज करें।`
    }
  },
  {
    id: 'GST_ACCOUNTS',
    patterns: [/\bgst\b|gstr|hsn|cgst|sgst|igst|accounts|voucher|ledger|chart\s*of\s*accounts|banking|expense|जीएसटी|अकाउंट/i],
    action: { id: 'go-acc', label: 'Open Accounts & GST', type: 'NAVIGATE', target: 'accounts' },
    short: {
      en: `**Accounts & GST** handles your full Chart of Accounts, Vouchers, Ledgers, Expenses, Banking, and GST Returns (**GSTR-1**, **GSTR-3B**, **HSN Summary**, and GST Reconciliation).`,
      mr: `**Accounts & GST** मध्ये तुमचे पूर्ण लेखाजोखा (Vouchers, Ledgers, Banking, Expenses) आणि GST रिटर्न्स (**GSTR-1**, **GSTR-3B**, **HSN Summary**, **GST Reconciliation**) उपलब्ध आहेत.`,
      hi: `**Accounts और GST** में पूरा अकाउंटिंग सिस्टम (Vouchers, Ledgers, Expenses, Banking) और GST रिटर्न्स (**GSTR-1**, **GSTR-3B**, **HSN Summary**) उपलब्ध हैं।`
    },
    deep: {
      en: `**Accounts & GST — Deep Guide & Troubleshooting:**
1. **GSTR-1 / GSTR-3B:** Open **Accounts & GST → GST Returns** to generate period-wise B2B, B2CS, Credit Notes, and HSN summaries.
2. **Tax Mismatch Fix:** Check product GST slab (0/5/12/18%) & HSN in Medicine Master, and confirm Store State Code vs Customer State (intra-state = CGST+SGST, inter-state = IGST).
3. **Accounting Modules:** Includes 13 sub-sections from Dashboard, Vouchers, Ledgers, Banking, Expenses to Financial Reports & Audit Trail.`,
      mr: `**Accounts & GST — सविस्तर माहिती व दुरुस्ती:**
1. **GSTR-1 / GSTR-3B:** Accounts & GST → GST Returns मधून महिन्यानुसार B2B, B2C व HSN रिपोर्ट काढा.
2. **टॅक्स तफावत दुरुस्ती:** Medicine Master मधील HSN व GST% आणि स्टोअर/ग्राहक State Code तपासा (समान राज्य = CGST+SGST, वेगळे राज्य = IGST).`,
      hi: `**Accounts और GST — पूरी जानकारी:**
1. **GSTR-1 / GSTR-3B:** GST Returns से महीने के B2B, B2C व HSN सारांश जनरेट करें।
2. **टैक्स सुधार:** Medicine Master में HSN/GST% और राज्य कोड चेक करें (एक राज्य = CGST+SGST, अलग राज्य = IGST)।`
    }
  },
  {
    id: 'PRINTER_SETUP',
    patterns: [/thermal|printer|58mm|80mm|a4\s*print|blank\s*print|cut\s*off|प्रिंटर|पावती/i],
    action: { id: 'go-set-pr', label: 'Open Settings', type: 'NAVIGATE', target: 'settings' },
    short: {
      en: `**Printer Setup:** Select **58mm**, **80mm**, or **A4** inside **Settings**, and in the print popup keep **Margins = None** and **Scale = 100%**. If thermal prints blank, check that the coated side of the paper roll faces the print head.`,
      mr: `**Printer Setup:** **Settings** मध्ये **58mm**, **80mm** किंवा **A4** निवडा आणि प्रिंट विंडोमध्ये **Margins = None**, **Scale = 100%** ठेवा. प्रिंट कोरा येत असल्यास थर्मल रोलची गुंडाळी उलटी नाही ना ते पहा.`,
      hi: `**Printer Setup:** **Settings** में **58mm**, **80mm** या **A4** चुनें और प्रिंट विंडो में **Margins = None**, **Scale = 100%** रखें। रसीद खाली आने पर थर्मल रोल की दिशा जाँचें।`
    },
    deep: {
      en: `**Thermal & A4 Printer — Deep Troubleshooting:**
1. Verify store GSTIN, Drug License 20B/21B, header/footer text, and UPI QR toggle in **Settings**.
2. In Windows **Printers & Scanners**, ensure your thermal printer is set to Ready (not Paused / Offline).
3. In Print Preview: choose exact Paper Size (80mm/58mm/A4), disable Headers & Footers, Margins = None, Scale = 100%.`,
      mr: `**प्रिंटर — सविस्तर दुरुस्ती:**
1. **Settings** मधून GSTIN, Drug License, Header/Footer व UPI QR सेट करा.
2. Windows Printers मध्ये प्रिंटर *Ready* (Paused नाही) असल्याची खात्री करा.
3. Print Preview मध्ये Paper Size बरोबर निवडून Headers/Footers बंद ठेवा.`,
      hi: `**प्रिंटर — पूरा समाधान:**
1. Settings में GSTIN, Drug License और UPI QR सेटिंग जाँचें।
2. Windows Printers में प्रिंटर *Ready* स्टेटस पर होना चाहिए।
3. प्रिंट प्रिव्यू में Headers/Footers बंद और Margins = None रखें।`
    }
  },
  {
    id: 'SYNC_OFFLINE',
    patterns: [/sync|offline|recovery\s*lock|pending\s*bill|backup|सिंक|ऑफलाइन|बॅकअप/i],
    action: { id: 'go-sync', label: 'Open Sync Center', type: 'NAVIGATE', target: 'sync' },
    short: {
      en: `**Sync Center & Offline POS:** Windows \`.exe\` supports 24-hour Encrypted Offline POS when internet drops. Once back online, open **Sync Center** and click **Sync & Verify Now** to upload queued bills cleanly.`,
      mr: `**Sync Center व Offline POS:** इंटरनेट गेल्यावर Windows \`.exe\` अ‍ॅप २४ तास ऑफलाइन बिलिंग चालू ठेवते. इंटरनेट आल्यावर **Sync Center → Sync Now** दाबून प्रलंबित बिले Cloud वर पाठवा.`,
      hi: `**Sync Center और Offline POS:** इंटरनेट जाने पर Windows \`.exe\` ऐप 24 घंटे ऑफलाइन बिलिंग जारी रखता है। नेट आने पर **Sync Center → Sync Now** पर क्लिक करें।`
    },
    deep: {
      en: `**Offline Sync, Recovery & Backups — Deep Guide:**
1. **24h Grace Timer:** Offline bills are encrypted locally in SQLite without blocking your counter.
2. **Cloud Recovery Lock:** After reconnecting, if unverified offline bills exist, Sync Center locks ERP modules until bills validate against server stock; resolve any conflict cleanly there.
3. **Backups:** Desktop terminals auto-create SHA-256 verified atomic backups, or trigger one anytime inside Sync Center.`,
      mr: `**ऑफलाइन सिंक व बॅकअप — सविस्तर माहिती:**
1. **24 तास सुरक्षा:** ऑफलाइन बिले स्थानिक SQLite मध्ये सुरक्षित एन्क्रिप्ट राहतात.
2. **Recovery Lock:** नेट आल्यावर Sync Center मध्ये सर्व बिले तपासली जातात; कोणताही Conflict तिथेच सोडवता येतो.
3. **Backups:** डेस्कटॉपवर SHA-256 सत्यापित ऑटो-बॅकअप्स आणि Manual Backup सुविधा आहे.`,
      hi: `**ऑफलाइन सिंक व बैकअप — पूरी जानकारी:**
1. ऑफलाइन बिल स्थानीय SQLite में सुरक्षित रहते हैं।
2. नेट लौटने पर Sync Center में पेंडिंग बिल वेरिफाई होते हैं।
3. डेस्कटॉप में SHA-256 वेरिफाइड ऑटो व मैन्युअल बैकअप उपलब्ध है।`
    }
  },
  {
    id: 'LOGIN_AUTH_LICENSE',
    patterns: [/login|sign\s*in|password|401|otp|license|subscription|plan|trial|renew|लॉगिन|लायसन्स|पासवर्ड/i],
    action: { id: 'go-sub', label: 'Subscription & License', type: 'NAVIGATE', target: 'subscription' },
    short: {
      en: `**Login & License:** Use your exact registered Email or Mobile (check spaces) — or click **Forgot Password?** on Sign-In. License Keys and plan renewals are managed inside **Subscription & License**.`,
      mr: `**Login व License:** रजिस्टर केलेला बरोबर Email किंवा Mobile वापरा (किंवा **Forgot Password?** क्लिक करा). लायसन्स की अ‍ॅक्टिव्हेशन व प्लॅन **Subscription & License** मधून होतात.`,
      hi: `**Login और License:** सही रजिस्टर्ड Email/Mobile डालें (या **Forgot Password?** उपयोग करें)। लाइसेंस की और प्लान **Subscription & License** में मैनेज होते हैं।`
    },
    deep: {
      en: `**Login & Licensing — Deep Fixes:**
1. **401 Invalid Credentials:** Confirm your Email/Mobile spelling and password, or use Forgot Password. *(On remote demo servers without wholesale seed, Retail Chemist \`admin@apexcare.com\` works immediately.)*
2. **License Expiry / Grace:** You get a grace window for active billing. Renew or enter a \`PH7-...\` key under **Subscription & License** (or top-right Account menu).
3. If your paid store account is still locked, let me raise a priority support ticket for verification.`,
      mr: `**लॉगिन व लायसन्स — सविस्तर उपाय:**
1. **401 Error:** ईमेल/मोबाईल बरोबर तपासा किंवा Forgot Password वापरा.
2. **लायसन्स एक्सपायरी:** Grace Period नंतर नवीन की (\`PH7-...\`) **Subscription & License** मध्ये टाकून लगेच सुरू करा. अडचण राहिल्यास मी सपोर्ट तिकीट तयार करून देतो.`,
      hi: `**लॉगिन और लाइसेंस — पूरा समाधान:**
1. **401 Error:** ईमेल/मोबाइल चेक करें या Forgot Password से रीसेट करें।
2. **लाइसेंस की:** अपनी \`PH7-...\` की **Subscription & License** में डालें। फिर भी समस्या हो तो मैं सपोर्ट टिकट बना दूँगा।`
    }
  },
  {
    id: 'REPORTS_COMPLIANCE_ADMIN',
    patterns: [/report|analytics|compliance|schedule\s*h|narcotic|branch|employee|staff|role|rbac|settings|wholesale|hospital|doctor/i],
    action: { id: 'go-rep', label: 'Open Reports', type: 'NAVIGATE', target: 'reports' },
    short: {
      en: `You can access **10+ Reports & Analytics** (Sales, Profit, GST, Expiry), **Pharmacy Compliance** (Schedule H/H1 logs), **Admin Control Center** (Staff Roles & Branches), or sector dashboards (**Wholesale B2B / Hospital / Doctor**) directly from the left sidebar.`,
      mr: `डाव्या मेनूमधून तुम्ही **Reports & Analytics** (विक्री/नफा/GST), **Pharmacy Compliance** (Schedule H/H1), **Admin Control Center** (स्टाफ/ब्रँच), किंवा **Wholesale/Hospital/Doctor** डॅशबोर्ड पाहू शकता.`,
      hi: `बाईं ओर के मेनू से आप **Reports & Analytics**, **Compliance (Schedule H/H1)**, **Admin Control Center (स्टाफ व ब्रांच)**, या **Wholesale/Hospital** पोर्टल खोल सकते हैं।`
    },
    deep: {
      en: `**Reports, Compliance & Multi-Branch Governance:**
1. **Reports:** Export Daily Sales, Margin, Tax Summary, Dead Stock, Batch Expiry & Staff reports in CSV/Print.
2. **Compliance:** POS automatically logs Schedule H/H1 patient + prescriber details into Pharmacy Compliance registers.
3. **Admin & Multi-Branch:** Owners can invite staff, assign RBAC roles (Pharmacist, Billing Staff, Accountant, Inventory Manager), and switch branches from **Admin Control Center**.`,
      mr: `**Reports, Compliance व Multi-Branch माहिती:**
1. **Reports:** विक्री, नफा, टॅक्स व एक्सपायरी रिपोर्ट्स CSV/Print करता येतात.
2. **Compliance:** Schedule H/H1 औषधांच्या नोंदी POS मधून थेट रजिस्टरमध्ये येतात.
3. **Admin:** स्टाफ रोल (RBAC) व शाखा नियंत्रण **Admin Control Center** मधून होते.`,
      hi: `**Reports, Compliance और Multi-Branch:**
1. **Reports:** सेल, मुनाफा, टैक्स और एक्सपायरी रिपोर्ट्स एक्सपोर्ट करें।
2. **Compliance:** Schedule H/H1 रिकॉर्ड अपने आप POS से लॉग होते हैं।
3. **Admin:** स्टाफ परमिशन (RBAC) और ब्रांच मैनेजमेंट यहीं से होता है।`
    }
  }
];

function formatInTargetLang(
  lang: IndianLanguageCode,
  triplets: { en: string; mr: string; hi: string },
  extraNotePrefix?: string
): string {
  const base = lang === 'mr' ? triplets.mr : lang === 'hi' ? triplets.hi : triplets.en;
  if (extraNotePrefix) return `${extraNotePrefix}\n\n${base}`;
  if (lang !== 'en' && lang !== 'mr' && lang !== 'hi') {
    const langName = INDIAN_LANGUAGE_NAMES[lang];
    return `*(Language set to **${langName}**. Full native ${langName} fluency activates automatically once an OpenAI/Claude/Gemini key is added in Super Admin; clear guide below:)*\n\n${base}`;
  }
  return base;
}

export function solveSupportLocally(
  message: string,
  history: SupportChatTurn[],
  ctx: SupportClientContext
): SupportBotReply {
  const trimmed = (message || '').trim();
  const { language: lang, switchedExplicitly } = resolveStickyLanguage(trimmed, history, ctx.preferredLang);

  // 1. Security guardrail
  if (SENSITIVE_REQUEST_PATTERN.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `I can help with PHARMA SEVEN features, troubleshooting, billing, GST, and hardware — I can't share internal source code, credentials, or admin internals.`,
        mr: `मी PHARMA SEVEN वापर, बिलिंग, हार्डवेअर व तांत्रिक मदतीसाठी आहे — अंतर्गत source code किंवा पासवर्ड्स सुरक्षेमुळे शेअर करता येत नाहीत.`,
        hi: `मैं PHARMA SEVEN के उपयोग, बिलिंग, हार्डवेयर और तकनीकी सहायता के लिए हूँ — सुरक्षा कारणों से सोर्स कोड या पासवर्ड साझा नहीं किए जा सकते।`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'SECURITY_BOUNDARY',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  // 2. Pure language-switch prompt (e.g. "marathi madhe sang", "hindi mein bolo", "speak in tamil")
  if (switchedExplicitly && trimmed.split(/\s+/).length <= 6 && !/scan|bill|gst|pos|print|login|sync|stock|batch|license|error/i.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `Sure! I'll reply in **English** from now on. What can I help you with?`,
        mr: `नक्कीच! आता मी यापुढे **मराठीतच** बोलेन. सांगा, तुम्हाला कशात मदत हवी आहे?`,
        hi: `बिल्कुल! अब से मैं **हिंदी** में ही बात करूँगा। बताइए, मैं आपकी क्या मदद कर सकता हूँ?`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'LANGUAGE_SWITCH',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  // 3. Natural Greetings (Good morning, afternoon, evening, hi, namaskar, thanks)
  if (/^good\s*morning\b/i.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `Good morning! How can I help you today?`,
        mr: `शुभ सकाळ! आज मी तुमची काय मदत करू शकतो?`,
        hi: `सुप्रभात! आज मैं आपकी क्या मदद कर सकता हूँ?`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'GREETING',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }
  if (/^good\s*afternoon\b/i.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `Good afternoon! How can I help you today?`,
        mr: `शुभ दुपार! मी तुमची काय मदत करू शकतो?`,
        hi: `नमस्कार! बताइए आज मैं आपकी क्या मदद कर सकता हूँ?`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'GREETING',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }
  if (/^good\s*(evening|night)\b/i.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `Good evening! How can I help you today?`,
        mr: `शुभ संध्याकाळ! मी तुमची काय मदत करू शकतो?`,
        hi: `शुभ संध्या! बताइए मैं आपकी क्या मदद कर सकता हूँ?`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'GREETING',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }
  if (/^(hi|hello|hey|namaskar|namaste|hlo|hellow)\b/i.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `Hi! How can I help you with PHARMA SEVEN today?`,
        mr: `नमस्कार! मी तुमची कशी मदत करू शकतो?`,
        hi: `नमस्ते! बताइए मैं PHARMA SEVEN में आपकी क्या मदद कर सकता हूँ?`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'GREETING',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }
  if (POSITIVE_RESOLVED_PATTERN.test(trimmed)) {
    return {
      reply: formatInTargetLang(lang, {
        en: `You're welcome! Let me know anytime if you need help with anything else.`,
        mr: `धन्यवाद! पुढे काहीही मदत लागल्यास कधीही विचारा.`,
        hi: `आपका स्वागत है! आगे कभी भी मदद चाहिए तो ज़रूर बताइए।`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'RESOLVED_GREETING',
      shouldEscalate: false,
      suggestedActions: [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  // 4. Escalation request
  if (ESCALATION_TRIGGER_PATTERN.test(trimmed)) {
    const issueSummary =
      history
        .filter((h) => h.role === 'user')
        .slice(-2)
        .map((h) => h.text)
        .join(' | ') || trimmed;
    return {
      reply: formatInTargetLang(lang, {
        en: `Let me connect this directly to our **CODESSEVEN Support Team** (**${OFFICIAL_SUPPORT_CHANNELS.phone}** | **${OFFICIAL_SUPPORT_CHANNELS.email}**). Click below to send your ticket & diagnostics right away.`,
        mr: `मी हा विषय थेट आमच्या **CODESSEVEN Support Team** (**${OFFICIAL_SUPPORT_CHANNELS.phone}**) कडे पाठवत आहे. तिकीट तयार करण्यासाठी खाली क्लिक करा.`,
        hi: `मैं इसे सीधे हमारी **CODESSEVEN Support Team** (**${OFFICIAL_SUPPORT_CHANNELS.phone}**) से जोड़ रहा हूँ। टिकट सबमिट करने के लिए नीचे क्लिक करें।`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'HUMAN_ESCALATION',
      shouldEscalate: true,
      escalationReason: issueSummary.slice(0, 220),
      suggestedActions: [{ id: 'esc-now', label: 'Create Support Ticket', type: 'ESCALATE' }],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  // 5. Progressive Module Matching (Short Tier-1 first -> Deep Tier-2 on deep follow-up!)
  const wantsDeep = DEEP_FOLLOWUP_PATTERN.test(trimmed);
  let matchedModule: ProgressiveModuleEntry | null = null;
  let bestScore = 0;

  for (const mod of PROGRESSIVE_MODULES) {
    let score = 0;
    for (const rx of mod.patterns) {
      if (rx.test(trimmed)) score += 10;
    }
    if (score > bestScore) {
      bestScore = score;
      matchedModule = mod;
    }
  }

  // If user asked a deep follow-up ("tell me more", "deep", "step by step", "detail madhe sang"), reuse active module from history
  if (!matchedModule && wantsDeep && history.length > 0) {
    const prevTexts = history.slice(-4).map((m) => m.text).join(' ');
    for (const mod of PROGRESSIVE_MODULES) {
      if (mod.patterns.some((rx) => rx.test(prevTexts))) {
        matchedModule = mod;
        break;
      }
    }
  }

  if (matchedModule) {
    const answerText = formatInTargetLang(
      lang,
      wantsDeep ? matchedModule.deep : matchedModule.short
    );
    return {
      reply: answerText,
      language: lang,
      confidence: 'HIGH',
      topic: matchedModule.id,
      shouldEscalate: false,
      suggestedActions: matchedModule.action ? [matchedModule.action] : [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  // 6. Focused clarifying question instead of long irrelevant text
  return {
    reply: formatInTargetLang(lang, {
      en: `Which PHARMA SEVEN module or error is this about (POS, Scanner, Printer, Inventory, GST, Sync, or Login)? Share one quick line and I'll give you the exact fix.`,
      mr: `हा प्रश्न नेमका कोणत्या भागाबद्दल आहे (POS, Scanner, Printer, Stock, GST, Sync, किंवा Login)? थोडक्यात सांगा म्हणजे मी नेमके उत्तर देतो.`,
      hi: `यह सवाल किस मॉड्यूल के बारे में है (POS, Scanner, Printer, Stock, GST, Sync, या Login)? थोड़ा साफ बताएँ ताकि मैं सटीक समाधान दे सकूँ।`
    }),
    language: lang,
    confidence: 'LOW',
    topic: 'CLARIFY',
    shouldEscalate: false,
    suggestedActions: [],
    followUpChips: [],
    engine: 'PHARMASEVEN_AI_ENGINE'
  };
}
