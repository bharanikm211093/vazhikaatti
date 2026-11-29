import type { Helpline } from './models';

// National helplines. Bundled in code (not fetched) so the emergency screen works fully offline.
export const HELPLINES: Helpline[] = [
  { number: '112', name: 'Emergency (police, fire, ambulance)', name_hi: 'आपातकाल (पुलिस, अग्नि, एम्बुलेंस)', name_ta: 'அவசர உதவி (காவல், தீ, ஆம்புலன்ஸ்)', icon: 'alert' },
  { number: '108', name: 'Ambulance (most states)', name_hi: 'एम्बुलेंस (अधिकांश राज्य)', name_ta: 'ஆம்புலன்ஸ் (பெரும்பாலான மாநிலங்கள்)', icon: 'ayushman_card' },
  { number: '1930', name: 'Cyber fraud: report money lost online', name_hi: 'साइबर धोखाधड़ी: ऑनलाइन पैसा गया हो', name_ta: 'சைபர் மோசடி: இணையத்தில் பணம் இழந்தால்', icon: 'shieldAlert' },
  { number: '181', name: 'Women helpline', name_hi: 'महिला हेल्पलाइन', name_ta: 'பெண்கள் உதவி எண்', icon: 'user' },
  { number: '1098', name: 'Child helpline', name_hi: 'चाइल्ड हेल्पलाइन', name_ta: 'குழந்தைகள் உதவி எண்', icon: 'birth_certificate' },
  { number: '14567', name: 'Elderline: senior citizens', name_hi: 'एल्डरलाइन: वरिष्ठ नागरिक', name_ta: 'எல்டர்லைன்: மூத்த குடிமக்கள்', icon: 'old_age_pension' },
  { number: '15100', name: 'Free legal aid (NALSA)', name_hi: 'मुफ़्त कानूनी सहायता (नालसा)', name_ta: 'இலவச சட்ட உதவி (நால்சா)', icon: 'scale' },
  { number: '1915', name: 'National Consumer Helpline', name_hi: 'राष्ट्रीय उपभोक्ता हेल्पलाइन', name_ta: 'தேசிய நுகர்வோர் உதவி எண்', icon: 'store' },
  { number: '14555', name: 'Ayushman Bharat (PM-JAY)', name_hi: 'आयुष्मान भारत (पीएम-जेएवाई)', name_ta: 'ஆயுஷ்மான் பாரத் (பிஎம்-ஜேஏஒய்)', icon: 'ayushman_card' },
  { number: '155261', name: 'PM-KISAN', name_hi: 'पीएम-किसान', name_ta: 'பிஎம்-கிசான்', icon: 'pm_kisan' },
];

export const helplineName = (h: Helpline, lang: string) => (lang === 'hi' && h.name_hi) || (lang === 'ta' && h.name_ta) || h.name;
