/**
 * Everything the assistant says that is not a form question, in every language.
 * These are fixed texts, so their audio is saved once under storage/audio/_system.
 */
import type { FieldDefinition } from "./form-schema";
import type { Lang } from "./languages";

export const PROMPTS = {
  /** Asks for the language itself: a name sounds much the same in several languages. */
  sayLanguage: {
    hi: "अपनी भाषा का नाम बोलिए।",
    en: "Say your language.",
    gu: "તમારી ભાષાનું નામ બોલો.",
    mr: "तुमच्या भाषेचे नाव सांगा.",
    bn: "আপনার ভাষার নাম বলুন।",
    kn: "ನಿಮ್ಮ ಭಾಷೆಯ ಹೆಸರು ಹೇಳಿ.",
  },
  confirmLanguage: {
    hi: "आपकी भाषा हिन्दी है? हाँ या नहीं बोलिए।",
    en: "Is your language English? Please say yes or no.",
    gu: "શું તમારી ભાષા ગુજરાતી છે? હા કે ના બોલો.",
    mr: "तुमची भाषा मराठी आहे का? होय किंवा नाही म्हणा.",
    bn: "আপনার ভাষা কি বাংলা? হ্যাঁ বা না বলুন।",
    kn: "ನಿಮ್ಮ ಭಾಷೆ ಕನ್ನಡವೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.",
  },
  chooseOutput: {
    hi: "फ़ॉर्म किस भाषा में चाहिए? हिन्दी, अंग्रेज़ी, गुजराती, मराठी, बंगाली या कन्नड़ बोलिए।",
    en: "Which language should the form be in? Say Hindi, English, Gujarati, Marathi, Bengali or Kannada.",
    gu: "ફોર્મ કઈ ભાષામાં જોઈએ છે? હિન્દી, અંગ્રેજી, ગુજરાતી, મરાઠી, બંગાળી કે કન્નડ બોલો.",
    mr: "फॉर्म कोणत्या भाषेत हवा आहे? हिंदी, इंग्रजी, गुजराती, मराठी, बंगाली किंवा कन्नड म्हणा.",
    bn: "ফর্ম কোন ভাষায় চান? হিন্দি, ইংরেজি, গুজরাটি, মারাঠি, বাংলা বা কন্নড় বলুন।",
    kn: "ಫಾರ್ಮ್ ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಬೇಕು? ಹಿಂದಿ, ಇಂಗ್ಲಿಷ್, ಗುಜರಾತಿ, ಮರಾಠಿ, ಬಂಗಾಳಿ ಅಥವಾ ಕನ್ನಡ ಎಂದು ಹೇಳಿ.",
  },
  chooseForm: {
    hi: "आपको कौन सा फ़ॉर्म भरना है? नीचे से एक चुनिए।",
    en: "Which form would you like to fill? Please choose one below.",
    gu: "તમારે કયું ફોર્મ ભરવું છે? નીચેથી એક પસંદ કરો.",
    mr: "तुम्हाला कोणता फॉर्म भरायचा आहे? खालीलपैकी एक निवडा.",
    bn: "আপনি কোন ফর্ম পূরণ করতে চান? নিচ থেকে একটি বেছে নিন।",
    kn: "ನೀವು ಯಾವ ಫಾರ್ಮ್ ತುಂಬಲು ಬಯಸುತ್ತೀರಿ? ಕೆಳಗಿನಿಂದ ಒಂದನ್ನು ಆರಿಸಿ.",
  },
  cardCheck: {
    hi: "मैंने आपके कार्ड से ये जानकारी भरी है। कृपया देख लीजिए। क्या यह सही है? हाँ या नहीं बोलिए।",
    en: "I filled these from your card. Please check them. Is this correct? Say yes or no.",
    gu: "મેં તમારા કાર્ડ પરથી આ વિગતો ભરી છે. કૃપા કરીને તપાસો. શું આ સાચું છે? હા કે ના બોલો.",
    mr: "मी तुमच्या कार्डवरून ही माहिती भरली आहे. कृपया तपासा. हे बरोबर आहे का? होय किंवा नाही म्हणा.",
    bn: "আমি আপনার কার্ড থেকে এই তথ্য ভরেছি। দেখে নিন। এটা কি ঠিক? হ্যাঁ বা না বলুন।",
    kn: "ನಿಮ್ಮ ಕಾರ್ಡ್‌ನಿಂದ ಈ ವಿವರಗಳನ್ನು ತುಂಬಿದ್ದೇನೆ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ. ಇದು ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.",
  },
  cardUnreadable: {
    hi: "इस फोटो से मैं कुछ नहीं पढ़ सका। इस फ़ॉर्म के लिए बताए गए दस्तावेज़ की साफ़ फोटो दीजिए।",
    en: "I could not read anything from that photo. Please use a clear photo of a document listed for this form.",
    gu: "આ ફોટામાંથી હું કંઈ વાંચી શક્યો નહીં. આ ફોર્મ માટે જણાવેલા દસ્તાવેજનો સ્પષ્ટ ફોટો આપો.",
    mr: "या फोटोमधून मला काहीही वाचता आले नाही. या फॉर्मसाठी सांगितलेल्या कागदपत्राचा स्पष्ट फोटो द्या.",
    bn: "এই ছবি থেকে কিছু পড়তে পারিনি। এই ফর্মের জন্য বলা নথির পরিষ্কার ছবি দিন।",
    kn: "ಈ ಫೋಟೋದಿಂದ ಏನನ್ನೂ ಓದಲಾಗಲಿಲ್ಲ. ಈ ಫಾರ್ಮ್‌ಗೆ ಹೇಳಿರುವ ದಾಖಲೆಯ ಸ್ಪಷ್ಟ ಫೋಟೋ ನೀಡಿ.",
  },
  cardFix: {
    hi: "कोई जानकारी गलत हो तो उस खाने पर टैप करके ठीक कीजिए। सब सही हो तो हाँ बोलिए।",
    en: "If something is wrong, tap that box to fix it. If everything is right, say yes.",
    gu: "કોઈ વિગત ખોટી હોય તો તે ખાના પર ટૅપ કરીને સુધારો. બધું સાચું હોય તો હા બોલો.",
    mr: "एखादी माहिती चुकीची असल्यास त्या रकान्यावर टॅप करून दुरुस्त करा. सर्व बरोबर असल्यास होय म्हणा.",
    bn: "কোনো তথ্য ভুল থাকলে সেই ঘরে ট্যাপ করে ঠিক করুন। সব ঠিক থাকলে হ্যাঁ বলুন।",
    kn: "ಯಾವುದಾದರೂ ವಿವರ ತಪ್ಪಿದ್ದರೆ ಆ ಬಾಕ್ಸ್ ಟ್ಯಾಪ್ ಮಾಡಿ ಸರಿಪಡಿಸಿ. ಎಲ್ಲವೂ ಸರಿಯಿದ್ದರೆ ಹೌದು ಎನ್ನಿ.",
  },
  confirmAnswer: {
    hi: "क्या यह सही है? हाँ या नहीं बोलिए।",
    en: "Is this correct? Please say yes or no.",
    gu: "શું આ સાચું છે? હા કે ના બોલો.",
    mr: "हे बरोबर आहे का? होय किंवा नाही म्हणा.",
    bn: "এটা কি ঠিক? হ্যাঁ বা না বলুন।",
    kn: "ಇದು ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.",
  },
  notUnderstood: {
    hi: "माफ़ कीजिए, मुझे समझ नहीं आया। कृपया फिर से बोलिए।",
    en: "Sorry, I did not understand. Please say it again.",
    gu: "માફ કરશો, મને સમજાયું નહીં. કૃપા કરીને ફરીથી બોલો.",
    mr: "क्षमा करा, मला समजले नाही. कृपया पुन्हा सांगा.",
    bn: "দুঃখিত, আমি বুঝতে পারিনি। অনুগ্রহ করে আবার বলুন।",
    kn: "ಕ್ಷಮಿಸಿ, ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.",
  },
  tryAgain: {
    hi: "ठीक है, कृपया फिर से बताइए।",
    en: "Okay, please tell me again.",
    gu: "ઠીક છે, કૃપા કરીને ફરીથી કહો.",
    mr: "ठीक आहे, कृपया पुन्हा सांगा.",
    bn: "ঠিক আছে, অনুগ্রহ করে আবার বলুন।",
    kn: "ಸರಿ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.",
  },
  skipHint: {
    hi: "आप जवाब टाइप कर सकते हैं, या इस सवाल को छोड़ सकते हैं।",
    en: "You can type your answer, or skip this question.",
    gu: "તમે જવાબ ટાઇપ કરી શકો છો, અથવા આ પ્રશ્ન છોડી શકો છો.",
    mr: "तुम्ही उत्तर टाइप करू शकता, किंवा हा प्रश्न वगळू शकता.",
    bn: "আপনি উত্তর টাইপ করতে পারেন, অথবা এই প্রশ্নটি বাদ দিতে পারেন।",
    kn: "ನೀವು ಉತ್ತರವನ್ನು ಟೈಪ್ ಮಾಡಬಹುದು, ಅಥವಾ ಈ ಪ್ರಶ್ನೆಯನ್ನು ಬಿಟ್ಟುಬಿಡಬಹುದು.",
  },
  review: {
    hi: "कृपया अपने जवाब जाँच लीजिए। कुछ बदलना हो तो उस खाने को दबाइए, नहीं तो फ़ॉर्म प्रिंट कीजिए।",
    en: "Please check your answers. Tap any box to change it, or print the form.",
    gu: "કૃપા કરીને તમારા જવાબ તપાસો. કંઈ બદલવું હોય તો તે ખાનું દબાવો, નહીં તો ફોર્મ પ્રિન્ટ કરો.",
    mr: "कृपया तुमची उत्तरे तपासा. काही बदलायचे असल्यास ते खाने दाबा, नाहीतर फॉर्म प्रिंट करा.",
    bn: "অনুগ্রহ করে আপনার উত্তরগুলি দেখে নিন। কিছু বদলাতে চাইলে সেই ঘরটি চাপুন, না হলে ফর্ম প্রিন্ট করুন।",
    kn: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಉತ್ತರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ. ಏನಾದರೂ ಬದಲಿಸಲು ಆ ಪೆಟ್ಟಿಗೆಯನ್ನು ಒತ್ತಿ, ಇಲ್ಲವಾದರೆ ಫಾರ್ಮ್ ಪ್ರಿಂಟ್ ಮಾಡಿ.",
  },
  youSaid: {
    hi: "आपने कहा:",
    en: "You said:",
    gu: "તમે કહ્યું:",
    mr: "तुम्ही म्हणालात:",
    bn: "আপনি বললেন:",
    kn: "ನೀವು ಹೇಳಿದ್ದು:",
  },
  correctIt: {
    hi: "ठीक है। जो गलत है सिर्फ़ वह बताइए, या पूरा जवाब फिर से बोलिए।",
    en: "Okay. Tell me just the part that is wrong, or say the whole answer again.",
    gu: "ઠીક છે. જે ખોટું છે ફક્ત તે કહો, અથવા આખો જવાબ ફરીથી બોલો.",
    mr: "ठीक आहे. जे चुकले आहे तेवढेच सांगा, किंवा पूर्ण उत्तर पुन्हा सांगा.",
    bn: "ঠিক আছে। শুধু ভুল অংশটি বলুন, অথবা পুরো উত্তর আবার বলুন।",
    kn: "ಸರಿ. ತಪ್ಪಾಗಿರುವ ಭಾಗವನ್ನು ಮಾತ್ರ ಹೇಳಿ, ಅಥವಾ ಪೂರ್ಣ ಉತ್ತರವನ್ನು ಮತ್ತೆ ಹೇಳಿ.",
  },
} as const satisfies Record<string, Record<Lang, string>>;

/** Said about a long number. {d} is replaced by its digits, so this audio is never saved. */
const NUMBER_PROMPTS = {
  moreDigits: {
    hi: "मुझे मिले: {d}। अब आगे के अंक बोलिए।",
    en: "I have {d}. Now say the next digits.",
    gu: "મને મળ્યા: {d}. હવે આગળના અંક બોલો.",
    mr: "मला मिळाले: {d}. आता पुढचे अंक सांगा.",
    bn: "পেয়েছি: {d}। এবার পরের অঙ্কগুলি বলুন।",
    kn: "ನನಗೆ ಸಿಕ್ಕಿದ್ದು: {d}. ಈಗ ಮುಂದಿನ ಅಂಕಿಗಳನ್ನು ಹೇಳಿ.",
  },
  tooManyDigits: {
    hi: "12 से ज़्यादा अंक हो गए। नंबर शुरू से फिर बोलिए।",
    en: "That is more than 12 digits. Please say the number again from the start.",
    gu: "12 થી વધુ અંક થઈ ગયા. નંબર શરૂઆતથી ફરી બોલો.",
    mr: "12 पेक्षा जास्त अंक झाले. क्रमांक सुरुवातीपासून पुन्हा सांगा.",
    bn: "১২টির বেশি অঙ্ক হয়ে গেছে। নম্বরটি প্রথম থেকে আবার বলুন।",
    kn: "12 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಅಂಕಿಗಳಾದವು. ಸಂಖ್ಯೆಯನ್ನು ಮೊದಲಿನಿಂದ ಮತ್ತೆ ಹೇಳಿ.",
  },
  invalidAadhaar: {
    hi: "{d} सही आधार नंबर नहीं है। कार्ड देखकर सभी 12 अंक फिर से बोलिए।",
    en: "{d} is not a valid Aadhaar number. Please check your card and say all 12 digits again.",
    gu: "{d} સાચો આધાર નંબર નથી. કાર્ડ જોઈને બધા 12 અંક ફરીથી બોલો.",
    mr: "{d} हा योग्य आधार क्रमांक नाही. कार्ड पाहून सर्व 12 अंक पुन्हा सांगा.",
    bn: "{d} সঠিক আধার নম্বর নয়। কার্ড দেখে ১২টি অঙ্ক আবার বলুন।",
    kn: "{d} ಸರಿಯಾದ ಆಧಾರ್ ಸಂಖ್ಯೆಯಲ್ಲ. ಕಾರ್ಡ್ ನೋಡಿ ಎಲ್ಲಾ 12 ಅಂಕಿಗಳನ್ನು ಮತ್ತೆ ಹೇಳಿ.",
  },
} as const satisfies Record<string, Record<Lang, string>>;

export type NumberPromptKey = keyof typeof NUMBER_PROMPTS;

export const numberPrompt = (key: NumberPromptKey, lang: Lang, digits = ""): string =>
  NUMBER_PROMPTS[key][lang].replace("{d}", (digits.match(/.{1,4}/g) ?? []).map((group) => [...group].join(" ")).join(", "));

export type PromptKey = keyof typeof PROMPTS;

export const promptText = (key: PromptKey, lang: Lang): string => PROMPTS[key][lang];

const RUPEES: Record<Lang, string> = { hi: "रुपये", en: "rupees", gu: "રૂપિયા", mr: "रुपये", bn: "টাকা", kn: "ರೂಪಾಯಿ" };

const MONTHS: Record<Lang, string[]> = {
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  gu: ["જાન્યુઆરી", "ફેબ્રુઆરી", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઑગસ્ટ", "સપ્ટેમ્બર", "ઑક્ટોબર", "નવેમ્બર", "ડિસેમ્બર"],
  mr: ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"],
  bn: ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"],
  kn: ["ಜನವರಿ", "ಫೆಬ್ರವರಿ", "ಮಾರ್ಚ್", "ಏಪ್ರಿಲ್", "ಮೇ", "ಜೂನ್", "ಜುಲೈ", "ಆಗಸ್ಟ್", "ಸೆಪ್ಟೆಂಬರ್", "ಅಕ್ಟೋಬರ್", "ನವೆಂಬರ್", "ಡಿಸೆಂಬರ್"],
};

/** How a stored value is read aloud: digits one by one, dates with the month in words. */
export function speakValue(field: FieldDefinition, value: string, lang: Lang): string {
  switch (field.type) {
    case "mobile":
    case "pin":
      return [...value].join(" ");
    case "aadhaar":
      return (value.match(/.{1,4}/g) ?? [value]).map((group) => [...group].join(" ")).join(", ");
    case "amount":
      return `${value} ${RUPEES[lang]}`;
    case "date": {
      const [day, month, year] = value.split("/");
      const name = MONTHS[lang][Number(month) - 1];
      return name ? `${Number(day)} ${name} ${year}` : value;
    }
    default:
      return value;
  }
}

/** "You said: <value>. Is this correct? Please say yes or no." */
export function readback(spokenValues: string[], lang: Lang): string {
  return `${PROMPTS.youSaid[lang]} ${spokenValues.join(", ")}. ${PROMPTS.confirmAnswer[lang]}`;
}
