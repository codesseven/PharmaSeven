// PHARMA SEVEN - Offline / Client Mirror of Progressive Human-Style Multilingual AI Engine
// Default: English | Sticky auto-switch to Marathi, Hindi, Gujarati, Tamil, Telugu, Kannada, Bengali, Malayalam, Punjabi.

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

export const SUPPORT_CHANNELS = {
  company: 'CODESSEVEN Support Desk',
  phone: '+91 98220 77889',
  whatsappNumber: '919822077889',
  email: 'support@codesseven.com',
  slaPriority: '15–30 mins (Critical POS/Hardware) | Under 2 hrs (Standard)'
};

const SENSITIVE_PATTERN =
  /source\s*code|database\s*password|jwt\s*secret|env\s*file|super[\s-]*admin\s*password|sub[\s-]*admin\s*password|sql\s*dump|api\s*key|backend\s*route|internal\s*schema|bypass\s*license|crack\s*license/i;

const ESCALATE_PATTERN =
  /(talk|speak|connect|call|contact)\s*(to|with)?\s*(a\s*)?(human|real\s*person|engineer|support|team|executive|agent)|(still\s*(not|doesn'?t|didn'?t|won'?t)\s*(work|fix|solve|connect|login))|(not\s*solved|unsolved|tried\s*everything|raise\s*ticket|create\s*ticket)|(ajun\s*(hot|chalat|zala)\s*nahi|engineer\s*la\s*(contact|call)|support\s*team|ticket\s*banva|abhi\s*bhi\s*nahi)/i;

const DEEP_FOLLOWUP =
  /\b(deep|detail|details|detailed|step\s*by\s*step|more|explain\s*more|full|complete|elaborate|tell\s*me\s*more|everything|all\s*steps|all\s*shortcuts|sagle|sagale|purn|ajun\s*sang|vistar|puri\s*jankari|aur\s*batao|detail\s*madhe|detail\s*mein)\b|अजून\s*सांग|सविस्तर|डिटेल|और\s*बताओ/i;

const POSITIVE_RESOLVED =
  /^(thanks|thank you|thx|tq|solved|working now|fixed|ok done|great|super|dhanyawad|shukriya|zala|chalala|ho gaya|ok thanks)\b/i;

const EXPLICIT_SWITCH: Array<{ code: IndianLanguageCode; rx: RegExp }> = [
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

const MARATHI_LEX =
  /[\u0900-\u097F].*(आहे|नाही|मला|कसे|करा|झाले|सांगा|मदत|बिल|दुकानात|येत)|\b(mala|ahe|aahe|nahi|zala|zale|kasa|kase|kara|karaycha|kadhaycha|disat|chalat|dukan|sanga|tyala|amhala|tumhi|koni|bolaycha|ajun|kuthun|kothe|pahijen|mhanje|mazya|tumchya|tyacha|hotat|hot\s*nahi)\b/i;

const HINDI_LEX =
  /[\u0900-\u097F].*(है|हैं|नहीं|मुझे|कैसे|करें|बताओ|मदद|हो\s*रहा|चाहिए|क्या)|\b(kaise|kya|chahiye|batao|bataiye|madad|samjhao|karna|karein|dikhao|mera|meri|aap|hum|bhai|nahi\s*ho\s*raha|chal\s*raha|dikkat|kijiye)\b/i;

export function resolveStickyLang(
  message: string,
  history: SupportChatTurn[] = [],
  preferred?: IndianLanguageCode | 'auto'
): { language: IndianLanguageCode; switched: boolean } {
  for (const r of EXPLICIT_SWITCH) {
    if (r.rx.test(message)) return { language: r.code, switched: true };
  }
  for (const s of SCRIPT_DETECTORS) {
    if (s.rx.test(message)) return { language: s.code, switched: false };
  }
  if (MARATHI_LEX.test(message)) return { language: 'mr', switched: false };
  if (HINDI_LEX.test(message)) return { language: 'hi', switched: false };
  if (/[\u0900-\u097F]/.test(message)) return { language: 'mr', switched: false };

  if (preferred && preferred !== 'auto' && preferred !== 'en') {
    return { language: preferred, switched: false };
  }

  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.language && h.language !== 'en') {
      return { language: h.language as IndianLanguageCode, switched: false };
    }
    for (const r of EXPLICIT_SWITCH) {
      if (r.rx.test(h.text)) return { language: r.code, switched: false };
    }
    if (h.role === 'user') {
      if (MARATHI_LEX.test(h.text)) return { language: 'mr', switched: false };
      if (HINDI_LEX.test(h.text)) return { language: 'hi', switched: false };
    }
  }

  return { language: preferred && preferred !== 'auto' ? preferred : 'en', switched: false };
}

interface ModuleGuide {
  id: string;
  patterns: RegExp[];
  action?: SupportSuggestedAction;
  short: { en: string; mr: string; hi: string };
  deep: { en: string; mr: string; hi: string };
}

const MODULES: ModuleGuide[] = [
  {
    id: 'BOT_SMALLTALK',
    patterns: [/\b(how\s*are\s*you|who\s*are\s*you|what\s*can\s*you\s*do|your\s*name|kasa\s*ahes|kaise\s*ho|tum\s*kaun)\b/i],
    short: {
      en: `I'm **Aria**, your PHARMA SEVEN AI Support Assistant! Ask me anything about POS, shortcuts, barcode scanner/stickers, GST, batch/expiry, offline sync, or troubleshooting.`,
      mr: `मी **Aria**, तुमची PHARMA SEVEN AI सपोर्ट असिस्टंट! POS, शॉर्टकट्स, स्कॅनर/स्टिकर, GST, बॅच किंवा कोणतीही तांत्रिक अडचण विचारू शकता.`,
      hi: `मैं **Aria**, आपकी PHARMA SEVEN AI सपोर्ट असिस्टेंट हूँ! POS, शॉर्टकट्स, स्कैनर, GST या कोई भी समस्या पूछ सकते हैं।`
    },
    deep: {
      en: `I answer in English, Marathi, Hindi, and other Indian languages, guide you across Retail/Wholesale/Hospital modules, and escalate tickets when needed.`,
      mr: `मी सर्व भारतीय भाषांत मार्गदर्शन करू शकते आणि गरज भासल्यास CODESSEVEN सपोर्ट तिकीट तयार करते.`,
      hi: `मैं सभी भारतीय भाषाओं में मदद कर सकती हूँ और ज़रूरत पड़ने पर सपोर्ट टिकट बना सकती हूँ।`
    }
  },
  {
    id: 'POS_RETURN',
    patterns: [/sales\s*return|credit\s*note|return\s*bill|bill\s*return|f8\b|माल\s*रिटर्न/i],
    action: { id: 'go-pos-ret', label: 'Open POS (F8)', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `Press \`F8\` inside POS Billing (or open **Sales Management**) to process a **Sales Return** and auto-update stock & ledger.`,
      mr: `**Sales Return** साठी POS मध्ये \`F8\` दाबा (किंवा **Sales Management** मधून बिल निवडा) — स्टॉक व खाते आपोआप अपडेट होतात.`,
      hi: `**Sales Return** के लिए POS में \`F8\` दबाएँ (या **Sales Management** खोलें) — स्टॉक अपने आप अपडेट हो जाएगा।`
    },
    deep: {
      en: `1. Press \`F8\` in POS or open Sales Management.\n2. Pick the invoice & return quantity.\n3. Confirm Cash refund or Credit adjustment.`,
      mr: `1. POS मध्ये \`F8\` दाबा.\n2. परत आलेली बॅच व Qty भरा.\n3. Cash/Udhaar निवडा व सेव्ह करा.`,
      hi: `1. POS में \`F8\` दबाएँ.\n2. वापस बैच व मात्रा भरें.\n3. Cash/Credit चुनकर सेव करें।`
    }
  },
  {
    id: 'POS_HOLD_RESUME',
    patterns: [/hold\s*bill|resume\s*bill|f7\b|alt\+h\b|बिल\s*होल्ड/i],
    action: { id: 'go-pos-hold', label: 'Open POS', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `Press \`F7\` inside POS to **Hold** the active bill and \`Alt+H\` anytime to **Resume** it.`,
      mr: `POS मध्ये चालू बिल बाजूला ठेवण्यासाठी \`F7\` (**Hold**) आणि पुन्हा सुरू करण्यासाठी \`Alt+H\` (**Resume**) दाबा.`,
      hi: `POS में बिल होल्ड करने के लिए \`F7\` और वापस खोलने के लिए \`Alt+H\` दबाएँ।`
    },
    deep: {
      en: `Press \`F7\` to freeze the current cart with batches intact, then \`Alt+H\` when the customer returns.`,
      mr: `ग्राहक बाजूला गेल्यावर \`F7\` दाबा, परत आल्यावर \`Alt+H\` ने बिल उघडून \`F10\`/\`F11\` ने प्रिंट करा.`,
      hi: `ग्राहक के रुकने पर \`F7\` दबाएँ, लौटने पर \`Alt+H\` से खोलकर बिल प्रिंट करें।`
    }
  },
  {
    id: 'POS_REPRINT_LAST',
    patterns: [/reprint|duplicate\s*bill|last\s*bill|ctrl\+shift\+p/i],
    action: { id: 'go-pos-rp', label: 'Open Sales', type: 'NAVIGATE', target: 'sales' },
    short: {
      en: `Press \`Ctrl+Shift+P\` inside POS to **Reprint the Last Bill** immediately, or use **Sales Management** for older invoices.`,
      mr: `POS मध्ये \`Ctrl+Shift+P\` दाबून **शेवटचे बिल Reprint** करा किंवा **Sales Management** मधून जुने बिल प्रिंट करा.`,
      hi: `POS में \`Ctrl+Shift+P\` से **आखिरी बिल Reprint** करें या **Sales Management** से पुराना बिल चुनें।`
    },
    deep: {
      en: `Press \`Ctrl+Shift+P\` in POS for instant Thermal/A4 reprint, or search any invoice by number/mobile in Sales Management.`,
      mr: `\`Ctrl+Shift+P\` ने शेवटची पावती लगेच निघते; जुन्या बिलांसाठी Sales Management वापरा.`,
      hi: `\`Ctrl+Shift+P\` से आखिरी रसीद तुरंत प्रिंट होती है; पुराने बिल Sales Management में खोजें।`
    }
  },
  {
    id: 'BARCODE_SCANNER',
    patterns: [/barcode\s*scan|scanner|laser\s*gun|2d\s*scan|usb\s*scan|bluetooth\s*scan|wireless\s*scan|serial\s*com|red\s*status|scan\s*nahi|gun\s*chal/i],
    action: { id: 'go-pos-sc', label: 'Open POS (F2)', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `**Barcode Scanner:** Confirm the USB dongle or Bluetooth scanner shows **Connected** in Windows and enable **Enter (CR) Suffix** in your scanner manual. Press \`F2\` in POS and scan.`,
      mr: `**Barcode Scanner:** USB डोंगल किंवा Windows Bluetooth मध्ये स्कॅनर **Connected** तपासा आणि स्कॅनरला **Enter (CR) Suffix** चालू ठेवा. POS वर \`F2\` दाबून स्कॅन करा.`,
      hi: `**Barcode Scanner:** USB डोंगल या Windows Bluetooth में स्कैनर **Connected** जाँचें और **Enter (CR) Suffix** ऑन करें। POS पर \`F2\` दबाकर स्कैन करें।`
    },
    deep: {
      en: `1. Connect USB/2.4G receiver directly to PC (or pair Bluetooth until Header badge turns Green READY).\n2. Scan **USB HID Mode** + **Enter (CR) Suffix** barcodes from scanner manual.\n3. Press \`F2\` in POS to scan 1D/2D QR & strip barcodes; Serial COM ports auto-pair in Windows \`.exe\`.`,
      mr: `1. USB/डोंगल थेट PC ला जोडा किंवा Bluetooth Connect करा.\n2. मॅन्युअलमधील **USB HID Mode** व **Enter (CR) Suffix** स्कॅन करा.\n3. POS मध्ये \`F2\` दाबून 1D/2D QR स्कॅन करा; Serial COM पोर्ट ऑटो-पेअर होतो.`,
      hi: `1. USB/डोंगल सीधे PC में लगाएँ या Bluetooth कनेक्ट करें।\n2. मैनुअल से **USB HID Mode** व **Enter Suffix** स्कैन करें।\n3. POS में \`F2\` दबाकर 1D/2D QR स्कैन करें; सीरियल COM पोर्ट ऑटो-पेअर होता है।`
    }
  },
  {
    id: 'BARCODE_STICKER_PRINT',
    patterns: [/sticker|label\s*print|barcode\s*print|print\s*barcode|38x25|50x25|50x30|60x40|qr\s*sticker|स्टिकर/i],
    action: { id: 'go-med-lbl', label: 'Open Medicine Master', type: 'NAVIGATE', target: 'medicines' },
    short: {
      en: `Press \`Alt+M\` in POS (or click Barcode icon in **Medicine Master / Inventory**), choose your Thermal/A4 label size, and print with Margins = None.`,
      mr: `POS मध्ये \`Alt+M\` दाबा (किंवा **Medicine Master / Inventory** मधून Barcode आयकॉन क्लिक करा), Thermal/A4 साईज निवडून Margins = None ठेवून प्रिंट करा.`,
      hi: `POS में \`Alt+M\` दबाएँ (या **Medicine Master / Inventory** से Barcode आइकन खोलें), Thermal/A4 साइज़ चुनें और Margins = None रखकर प्रिंट करें।`
    },
    deep: {
      en: `1. Supports Thermal rolls (\`38×25\`, \`50×25\`, \`50×30\`, \`60×40mm\`, 2-Up) and A4 sheets (24/40/65).\n2. Choose 1D Code128 or 2D QR and toggle MRP/Batch/Expiry/Copies.\n3. Keep print Scale = 100% and Margins = None so labels never clip.`,
      mr: `1. Thermal रोल (\`38×25\` ते \`60×40mm\`, 2-Up) आणि A4 (24/40/65) सपोर्ट आहे.\n2. 1D/2D QR, MRP, Batch, Expiry आणि copies निवडा.\n3. Scale = 100% व Margins = None ठेवा.`,
      hi: `1. Thermal रोल (\`38×25\` से \`60×40mm\`, 2-Up) व A4 (24/40/65) सपोर्टेड हैं।\n2. 1D/2D QR, MRP, Batch, Expiry व कॉपी सेट करें।\n3. Scale = 100% व Margins = None रखें।`
    }
  },
  {
    id: 'POS_BILLING',
    patterns: [/\bpos\b|pos\s*bill|fast\s*bill|counter\s*bill|checkout|hold\s*bill|sales\s*return|credit\s*note|बिलिंग/i],
    action: { id: 'go-pos', label: 'Open POS Billing', type: 'NAVIGATE', target: 'pos' },
    short: {
      en: `**POS Billing** handles fast barcode billing with FEFO batch selection, Schedule H/H1 alerts, Cash/UPI/Card/Credit, Hold/Resume, and Thermal/A4 invoice printing.`,
      mr: `**POS Billing** मध्ये बारकोड स्कॅन करून FEFO बॅचनुसार झटपट बिल, Cash/UPI/Card/Credit पेमेंट, Hold/Resume व Thermal/A4 पावती प्रिंट करता येते.`,
      hi: `**POS Billing** में बारकोड स्कैन करके FEFO बैच के साथ तेज़ बिल, Cash/UPI/Card/Credit पेमेंट, Hold/Resume और Thermal/A4 प्रिंट मिलता है।`
    },
    deep: {
      en: `1. Scan barcode (\`F2\`) or search (\`F3\`); press \`Ctrl+Q\` / \`*\` to adjust Qty.\n2. Pick payment (\`Alt+C\` Cash, \`Alt+U\` UPI+QR, \`Alt+D\` Card, \`Alt+K\` Credit) or Hold (\`F7\` / \`Alt+H\`).\n3. Finish bill in \`.exe\`: \`F10\` Thermal, \`F11\` A4 GST, \`F12\` 0ms Save only.`,
      mr: `1. \`F2\` स्कॅन किंवा \`F3\` सर्च करा; \`Ctrl+Q\` किंवा \`*\` ने Qty बदला.\n2. \`Alt+C\` Cash, \`Alt+U\` UPI, \`F7\` Hold / \`Alt+H\` Resume करा.\n3. \`.exe\` मध्ये \`F10\` Thermal, \`F11\` A4 किंवा \`F12\` ने बिल सेव्ह करा.`,
      hi: `1. \`F2\` स्कैन या \`F3\` सर्च करें; \`Ctrl+Q\` से Qty बदलें।\n2. \`Alt+C\` Cash, \`Alt+U\` UPI, \`F7\` Hold / \`Alt+H\` रिज़्यूम करें।\n3. \`.exe\` में \`F10\` Thermal, \`F11\` A4 या \`F12\` से बिल सेव करें।`
    }
  },
  {
    id: 'EXE_SHORTCUTS',
    patterns: [/shortcut|key\s*board|f1\b|f10\b|f11\b|f12\b|ctrl\+|alt\+|शॉर्टकट/i],
    action: { id: 'open-sc', label: 'Shortcuts (F1)', type: 'OPEN_SHORTCUTS' },
    short: {
      en: `Press \`F1\` inside the Windows \`.exe\` app to view, customize, or reset all keyboard shortcuts (\`F2\` POS, \`F3\` Search, \`Ctrl+Q\` Qty, \`F10\` Thermal, \`F11\` A4, \`F12\` Save).`,
      mr: `Windows \`.exe\` मध्ये \`F1\` दाबून तुम्ही सर्व शॉर्टकट्स पाहू, बदलू किंवा Reset करू शकता (\`F2\` POS, \`F3\` Search, \`Ctrl+Q\` Qty, \`F10\` Thermal, \`F11\` A4, \`F12\` Save).`,
      hi: `Windows \`.exe\` में \`F1\` दबाकर आप सभी शॉर्टकट्स देख, बदल या रीसेट कर सकते हैं (\`F2\` POS, \`F3\` Search, \`F10\` Thermal, \`F11\` A4, \`F12\` Save)।`
    },
    deep: {
      en: `**Full List:** \`F1\` Editor | \`F2\` Barcode | \`F3\` Item | \`F4\` Customer | \`Ctrl+Q\` Qty | \`Ctrl+D\` Disc | \`Alt+C/U/D/K\` Payments | \`F7\` Hold / \`Alt+H\` Resume | \`F8\` Return | \`F9\` Clear | \`Alt+M\` Stickers | \`F10\` Thermal | \`F11\` A4 | \`F12\` Save Only | \`Ctrl+Shift+C/U\` 1-Key Print.`,
      mr: `**सर्व शॉर्टकट्स:** \`F1\` एडिटर | \`F2\` बारकोड | \`F3\` आयटम | \`F4\` ग्राहक | \`Ctrl+Q\` Qty | \`Alt+C/U/D/K\` पेमेंट | \`F7\`/\`Alt+H\` Hold | \`F8\` Return | \`Alt+M\` स्टीकर | \`F10\` Thermal | \`F11\` A4 | \`F12\` Save | \`Ctrl+Shift+C/U\` 1-Key Print.`,
      hi: `**सभी शॉर्टकट्स:** \`F1\` एडिटर | \`F2\` बारकोड | \`F3\` सर्च | \`Ctrl+Q\` Qty | \`Alt+C/U/D/K\` पेमेंट | \`F7\`/\`Alt+H\` Hold | \`F8\` Return | \`Alt+M\` स्टिकर | \`F10\` Thermal | \`F11\` A4 | \`F12\` सेव।`
    }
  },
  {
    id: 'MEDICINES_INVENTORY',
    patterns: [/inventory|stock|medicine|cosmetic|pad|sanitary|zandu|balm|shampoo|cold\s*drink|fmcg|general|batch|expir|purchase|supplier|gst|gstr|customer|udhaar|printer|sync|offline|login|password|license|report|branch|staff/i],
    short: {
      en: `Open the matching module in the left menu (or tell me the specific screen/issue — e.g. Purchase, Batch Expiry, GST, Printer, Sync, or Login — and I'll give you the exact step).`,
      mr: `डाव्या मेनूमधून संबंधित विभाग उघडा (किंवा नेमके मॉड्यूल/समस्या सांगा — जसे Purchase, Expiry, GST, Printer, Sync, Login — मी लगेच नेमकी पायरी सांगतो).`,
      hi: `बाईं ओर के मेनू से संबंधित सेक्शन खोलें (या ठीक स्क्रीन/समस्या बताएँ — जैसे Purchase, Expiry, GST, Printer, Sync, Login — मैं तुरंत सही स्टेप बताऊँगा)।`
    },
    deep: {
      en: `Key paths: **Medicine Master** (1-Click Quick Presets for Cosmetics/Pads/Balms/Cold Drinks + auto HSN/GST) • **Batch & Expiry** (FEFO & Quarantine) • **Accounts & GST** (GSTR-1/3B & HSN) • **Sync Center** (Offline bills & backups) • **Settings** (58/80mm/A4 Printer & UPI).`,
      mr: `प्रमुख विभाग: **Medicine Master** (General व औषधांसाठी Quick Presets) • **Batch & Expiry** (FEFO) • **Accounts & GST** (GSTR-1/3B) • **Sync Center** (ऑफलाइन सिंक) • **Settings** (प्रिंटर सेटअप).`,
      hi: `मुख्य सेक्शन: **Medicine Master** (Quick Presets) • **Batch & Expiry** (FEFO) • **Accounts & GST** (GSTR-1/3B) • **Sync Center** • **Settings** (प्रिंटर सेटअप)।`
    }
  }
];

function pickText(lang: IndianLanguageCode, triplets: { en: string; mr: string; hi: string }): string {
  return lang === 'mr' ? triplets.mr : lang === 'hi' ? triplets.hi : triplets.en;
}

export function solveSupportOfflineFallback(
  message: string,
  history: SupportChatTurn[],
  ctx: SupportClientContext
): SupportBotReply {
  const trimmed = String(message || '').trim();
  const { language: lang, switched } = resolveStickyLang(trimmed, history, ctx.preferredLang);

  if (SENSITIVE_PATTERN.test(trimmed)) {
    return {
      reply: pickText(lang, {
        en: `I help with PHARMA SEVEN features, billing, GST, and hardware — internal source code or credentials cannot be shared.`,
        mr: `मी फक्त सॉफ्टवेअर वापर, बिलिंग व तांत्रिक मदतीसाठी आहे — अंतर्गत कोड किंवा पासवर्ड्स देता येत नाहीत.`,
        hi: `मैं केवल सॉफ्टवेयर उपयोग, बिलिंग और तकनीकी सहायता के लिए हूँ — सोर्स कोड या पासवर्ड साझा नहीं किए जा सकते।`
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

  if (switched && trimmed.split(/\s+/).length <= 6) {
    return {
      reply: pickText(lang, {
        en: `Sure! I'll respond in **English** now. How can I help?`,
        mr: `नक्कीच! आता मी **मराठीतच** बोलेन. काय मदत करू?`,
        hi: `बिल्कुल! अब से मैं **हिंदी** में बात करूँगा। क्या मदद करूँ?`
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

  if (/^good\s*morning\b/i.test(trimmed)) {
    return {
      reply: pickText(lang, {
        en: `Good morning! How can I help you today?`,
        mr: `शुभ सकाळ! मी काय मदत करू शकतो?`,
        hi: `सुप्रभात! मैं आपकी क्या मदद कर सकता हूँ?`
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

  if (/^good\s*(afternoon|evening|night)\b/i.test(trimmed) || /^(hi|hello|hey|namaskar|namaste)\b/i.test(trimmed)) {
    return {
      reply: pickText(lang, {
        en: `Hi! How can I help you with PHARMA SEVEN today?`,
        mr: `नमस्कार! मी तुमची कशी मदत करू शकतो?`,
        hi: `नमस्ते! बताइए मैं आपकी क्या मदद कर सकता हूँ?`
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

  if (POSITIVE_RESOLVED.test(trimmed)) {
    return {
      reply: pickText(lang, {
        en: `You're welcome! Let me know anytime if you need more help.`,
        mr: `धन्यवाद! आणखी मदत लागल्यास कधीही विचारा.`,
        hi: `धन्यवाद! आगे कभी भी मदद चाहिए तो बताइए।`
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

  if (ESCALATE_PATTERN.test(trimmed)) {
    return {
      reply: pickText(lang, {
        en: `Let me connect you with our support team (${SUPPORT_CHANNELS.phone} | ${SUPPORT_CHANNELS.email}).`,
        mr: `मी तुम्हाला आमच्या सपोर्ट टीमशी जोडत आहे (${SUPPORT_CHANNELS.phone}).`,
        hi: `मैं आपको हमारी सपोर्ट टीम से जोड़ रहा हूँ (${SUPPORT_CHANNELS.phone}).`
      }),
      language: lang,
      confidence: 'HIGH',
      topic: 'HUMAN_ESCALATION',
      shouldEscalate: true,
      escalationReason: trimmed.slice(0, 200),
      suggestedActions: [{ id: 'esc-now', label: 'Create Support Ticket', type: 'ESCALATE' }],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  const wantsDeep = DEEP_FOLLOWUP.test(trimmed);
  let match = MODULES.find((m) => m.patterns.some((rx) => rx.test(trimmed))) || null;
  if (!match && wantsDeep && history.length > 0) {
    const prev = history.slice(-4).map((h) => h.text).join(' ');
    match = MODULES.find((m) => m.patterns.some((rx) => rx.test(prev))) || null;
  }

  if (match) {
    return {
      reply: pickText(lang, wantsDeep ? match.deep : match.short),
      language: lang,
      confidence: 'HIGH',
      topic: match.id,
      shouldEscalate: false,
      suggestedActions: match.action ? [match.action] : [],
      followUpChips: [],
      engine: 'PHARMASEVEN_AI_ENGINE'
    };
  }

  return {
    reply: pickText(lang, {
      en: `Which screen or issue is this about (POS, Scanner, Printer, Stock, GST, Sync, or Login)?`,
      mr: `हा प्रश्न नेमका कोणत्या भागाबद्दल आहे (POS, Scanner, Printer, Stock, GST, Sync, किंवा Login)?`,
      hi: `यह सवाल किस सेक्शन के बारे में है (POS, Scanner, Printer, Stock, GST, Sync, या Login)?`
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
