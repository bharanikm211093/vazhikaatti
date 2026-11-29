// Registry of every microfrontend. The shell builds its navigation and its federated routes
// from this list, so adding a domain is one entry here plus one remote app.

export type Lang3 = { en: string; hi: string; ta: string };

export interface DomainEntry {
  /** URL segment and data key, e.g. "land" -> /land */
  id: string;
  /** Native Federation remote name (apps/<remote>) */
  remote: string;
  icon: string;
  name: Lang3;
  blurb: Lang3;
  group: 'core' | 'service' | 'citizen' | 'operator';
  /** Shown as a tile on the home screen */
  home?: boolean;
}

export const DOMAINS: DomainEntry[] = [
  { id: 'voice', remote: 'mfe-voice', icon: 'mic', group: 'core',
    name: { en: 'Voice assistant', hi: 'आवाज़ सहायक', ta: 'குரல் உதவியாளர்' },
    blurb: { en: 'Speak in your language and get every step', hi: 'अपनी भाषा में बोलिए, हर कदम जानिए', ta: 'உங்கள் மொழியில் பேசுங்கள், ஒவ்வொரு படியும் தெரியும்' } },
  { id: 'schemes', remote: 'mfe-schemes', icon: 'sparkle', group: 'core', home: true,
    name: { en: 'Schemes for you', hi: 'आपके लिए योजनाएँ', ta: 'உங்களுக்கான திட்டங்கள்' },
    blurb: { en: 'Answer a few questions, see what you can get', hi: 'कुछ सवालों के जवाब दें, देखें क्या मिल सकता है', ta: 'சில கேள்விகள், உங்களுக்கு என்ன கிடைக்கும் என்று பாருங்கள்' } },
  { id: 'services', remote: 'mfe-services', icon: 'grid', group: 'core',
    name: { en: 'All services', hi: 'सभी सेवाएँ', ta: 'அனைத்து சேவைகள்' },
    blurb: { en: 'Search every service and guide', hi: 'हर सेवा और मार्गदर्शन खोजें', ta: 'எல்லா சேவைகளையும் தேடுங்கள்' } },
  { id: 'certificates', remote: 'mfe-certificates', icon: 'award', group: 'service', home: true,
    name: { en: 'Certificates', hi: 'प्रमाण पत्र', ta: 'சான்றிதழ்கள்' },
    blurb: { en: 'Birth, death, income, caste and more', hi: 'जन्म, मृत्यु, आय, जाति और अधिक', ta: 'பிறப்பு, இறப்பு, வருமானம், சாதி மற்றும் பல' } },
  { id: 'agriculture', remote: 'mfe-agriculture', icon: 'pm_kisan', group: 'service', home: true,
    name: { en: 'Farmers', hi: 'किसान', ta: 'விவசாயிகள்' },
    blurb: { en: 'PM-KISAN, crop insurance, credit', hi: 'पीएम-किसान, फसल बीमा, ऋण', ta: 'பிஎம்-கிசான், பயிர் காப்பீடு, கடன்' } },
  { id: 'healthcare', remote: 'mfe-healthcare', icon: 'ayushman_card', group: 'service', home: true,
    name: { en: 'Health', hi: 'स्वास्थ्य', ta: 'சுகாதாரம்' },
    blurb: { en: 'Ayushman card, maternity, health ID', hi: 'आयुष्मान कार्ड, मातृत्व, हेल्थ आईडी', ta: 'ஆயுஷ்மான் அட்டை, மகப்பேறு, சுகாதார அடையாளம்' } },
  { id: 'education', remote: 'mfe-education', icon: 'scholarship', group: 'service', home: true,
    name: { en: 'Education', hi: 'शिक्षा', ta: 'கல்வி' },
    blurb: { en: 'Scholarships, exams, marksheets', hi: 'छात्रवृत्ति, परीक्षा, अंकपत्र', ta: 'உதவித்தொகை, தேர்வுகள், மதிப்பெண் சான்று' } },
  { id: 'employment', remote: 'mfe-employment', icon: 'briefcase', group: 'service', home: true,
    name: { en: 'Jobs & skills', hi: 'रोज़गार और कौशल', ta: 'வேலை & திறன்' },
    blurb: { en: 'Job portals, apprenticeships, e-Shram', hi: 'नौकरी पोर्टल, अप्रेंटिसशिप, ई-श्रम', ta: 'வேலை தளங்கள், தொழில் பயிற்சி, இ-ஷ்ரம்' } },
  { id: 'land', remote: 'mfe-land', icon: 'map', group: 'service', home: true,
    name: { en: 'Land & property', hi: 'ज़मीन और संपत्ति', ta: 'நிலம் & சொத்து' },
    blurb: { en: 'EC, patta, registration, safe buying', hi: 'ईसी, पट्टा, रजिस्ट्री, सुरक्षित खरीद', ta: 'வில்லங்கச் சான்று, பட்டா, பதிவு, பாதுகாப்பான வாங்குதல்' } },
  { id: 'business', remote: 'mfe-business', icon: 'store', group: 'service', home: true,
    name: { en: 'Business', hi: 'व्यवसाय', ta: 'தொழில்' },
    blurb: { en: 'Udyam, GST, FSSAI, loans', hi: 'उद्यम, जीएसटी, एफएसएसएआई, ऋण', ta: 'உத்யம், ஜிஎஸ்டி, எஃப்எஸ்எஸ்ஏஐ, கடன்' } },
  { id: 'legal', remote: 'mfe-legal', icon: 'scale', group: 'service', home: true,
    name: { en: 'Legal help', hi: 'कानूनी सहायता', ta: 'சட்ட உதவி' },
    blurb: { en: 'FIR, cyber crime, consumer, free legal aid', hi: 'एफआईआर, साइबर अपराध, उपभोक्ता, मुफ़्त कानूनी सहायता', ta: 'எஃப்ஐஆர், சைபர் குற்றம், நுகர்வோர், இலவச சட்ட உதவி' } },
  { id: 'grievance', remote: 'mfe-grievance', icon: 'megaphone', group: 'citizen', home: true,
    name: { en: 'Complaints', hi: 'शिकायत', ta: 'புகார்' },
    blurb: { en: 'Draft a complaint when work is stuck', hi: 'काम अटका हो तो शिकायत लिखें', ta: 'வேலை தாமதமானால் புகார் எழுதுங்கள்' } },
  { id: 'fraud', remote: 'mfe-fraud', icon: 'shieldAlert', group: 'citizen', home: true,
    name: { en: 'Fraud protection', hi: 'धोखाधड़ी से बचाव', ta: 'மோசடி பாதுகாப்பு' },
    blurb: { en: 'Check a website, fee or message', hi: 'वेबसाइट, फ़ीस या संदेश जाँचें', ta: 'இணையதளம், கட்டணம், செய்தியை சரிபாருங்கள்' } },
  { id: 'wallet', remote: 'mfe-wallet', icon: 'wallet', group: 'citizen',
    name: { en: 'My documents', hi: 'मेरे दस्तावेज़', ta: 'என் ஆவணங்கள்' },
    blurb: { en: 'Track which documents you have', hi: 'कौन से दस्तावेज़ हैं, यह रखें', ta: 'உங்களிடம் உள்ள ஆவணங்கள்' } },
  { id: 'dashboard', remote: 'mfe-dashboard', icon: 'layout', group: 'citizen',
    name: { en: 'My tasks', hi: 'मेरे काम', ta: 'என் பணிகள்' },
    blurb: { en: 'Your applications and next steps', hi: 'आपके आवेदन और अगले कदम', ta: 'உங்கள் விண்ணப்பங்கள், அடுத்த படிகள்' } },
  { id: 'notifications', remote: 'mfe-notifications', icon: 'bell', group: 'citizen',
    name: { en: 'Reminders', hi: 'रिमाइंडर', ta: 'நினைவூட்டல்கள்' },
    blurb: { en: 'Deadlines and alerts', hi: 'समय-सीमा और अलर्ट', ta: 'கெடு தேதிகள், எச்சரிக்கைகள்' } },
  { id: 'analytics', remote: 'mfe-analytics', icon: 'chart', group: 'operator',
    name: { en: 'Insights', hi: 'जानकारी', ta: 'புள்ளிவிவரம்' },
    blurb: { en: 'Private usage insights on this device', hi: 'इस डिवाइस पर निजी उपयोग जानकारी', ta: 'இந்த சாதனத்தில் தனிப்பட்ட பயன்பாட்டு விவரம்' } },
  { id: 'admin', remote: 'mfe-admin', icon: 'cog', group: 'operator',
    name: { en: 'Administration', hi: 'प्रशासन', ta: 'நிர்வாகம்' },
    blurb: { en: 'System health and content status', hi: 'सिस्टम और सामग्री की स्थिति', ta: 'அமைப்பு நிலை, உள்ளடக்க நிலை' } },
  { id: 'auth', remote: 'mfe-auth', icon: 'user', group: 'operator',
    name: { en: 'Sign in', hi: 'साइन इन', ta: 'உள்நுழைவு' },
    blurb: { en: 'Profile, consent and privacy', hi: 'प्रोफ़ाइल, सहमति और गोपनीयता', ta: 'சுயவிவரம், ஒப்புதல், தனியுரிமை' } },
];

export const domainById = (id: string) => DOMAINS.find((d) => d.id === id);
export const pick = (lang: string, v: Lang3 | string | undefined): string =>
  !v ? '' : typeof v === 'string' ? v : (v as Record<string, string>)[lang] ?? v.en;
