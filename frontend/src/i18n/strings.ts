/** Every piece of screen text, in each language. Spoken prompts live in prompts.json. */
import type { Lang } from "./languages";
import prompts from "./prompts.json";

export interface Strings {
  chooseLanguage: string;
  listeningForName: string;
  heardName: string;
  languageIs: string;
  yes: string;
  no: string;
  questionOf: (index: number, total: number) => string;
  review: string;
  restart: string;
  heard: string;
  understood: string;
  confirmQuestion: string;
  skip: string;
  keepPrevious: string;
  typeInstead: string;
  send: string;
  speak: string;
  stop: string;
  replay: string;
  speaking: string;
  starting: string;
  listening: string;
  understanding: string;
  typed: string;
  incomplete: string;
  change: string;
  print: string;
  notSubmitted: string;
  originalForm: string;
  translatedForm: string;
  waitingForYes: string;
  answerGoesHere: string;
  translationTab: string;
  steps: [string, string, string, string];
  micErrors: Record<string, string>;
  llmError: string;
  /** Shown when no speech key is set. */
  keyNotSet: string;
  pickLanguage: string;
  typeAnswer: string;
  typedNotUnderstood: string;
}

export const STRINGS: Record<Lang, Strings> = {
  hi: {
    chooseLanguage: "या अपनी भाषा चुनिए",
    listeningForName: "अपना नाम बोलिए, हम आपकी भाषा पहचानेंगे।",
    heardName: "आपने कहा",
    languageIs: "आपकी भाषा हिन्दी है?",
    yes: "हाँ",
    no: "नहीं",
    questionOf: (index, total) => `सवाल ${index} / ${total}`,
    review: "जाँच",
    restart: "नया शुरू करें",
    heard: "आपने कहा",
    understood: "हमने समझा",
    confirmQuestion: "क्या यह सही है?",
    skip: "यह सवाल छोड़ें (अधूरा रहेगा)",
    keepPrevious: "पुराना जवाब रहने दें",
    typeInstead: "आवाज़ काम न करे तो टाइप करें",
    send: "भेजें",
    speak: "बोलने के लिए दबाइए",
    stop: "रोकें",
    replay: "सवाल फिर सुनें",
    speaking: "सवाल सुनिए…",
    starting: "माइक चालू हो रहा है…",
    listening: "सुन रहे हैं, अब बोलिए",
    understanding: "समझ रहे हैं…",
    typed: "टाइप किया",
    incomplete: "अधूरा",
    change: "बदलें",
    print: "प्रिंट करें / PDF सेव करें",
    notSubmitted: "फ़ॉर्म प्रिंट करके हस्ताक्षर कीजिए और काउंटर पर दीजिए। यह कहीं जमा नहीं हुआ है।",
    originalForm: "मूल फ़ॉर्म",
    translatedForm: "आपकी भाषा में अनुवाद",
    waitingForYes: "आपकी “हाँ” का इंतज़ार",
    answerGoesHere: "आपका जवाब यहाँ आएगा",
    translationTab: "आपकी भाषा",
    steps: ["भाषा", "फ़ॉर्म", "सवाल", "जाँच"],
    micErrors: {
      "no-speech": "आवाज़ सुनाई नहीं दी। माइक दबाकर फिर बोलिए।",
      "not-allowed": "माइक की अनुमति दीजिए।",
      "audio-capture": "माइक नहीं मिला।",
      network: "आवाज़ पहचान सेवा से संपर्क नहीं हुआ। टाइप कर सकते हैं।",
      "service-not-allowed": "आवाज़ पहचान चालू नहीं है। टाइप कर सकते हैं।",
      "language-not-supported": "इस ब्राउज़र में यह भाषा नहीं चलती। टाइप कर सकते हैं।",
      unsupported: "इस ब्राउज़र में माइक उपलब्ध नहीं है। localhost:3000 खोलें।",
      unknown: "कुछ गड़बड़ हुई। फिर से कोशिश कीजिए।",
    },
    llmError: "जवाब समझने वाली सेवा से संपर्क नहीं हुआ। फिर से कोशिश कीजिए।",
    keyNotSet: "आवाज़ पहचान (speech-to-text) की key सेट नहीं है। आप कीबोर्ड से टाइप करके जवाब दे सकते हैं।",
    pickLanguage: "अपनी भाषा चुनिए।",
    typeAnswer: "अपना जवाब यहाँ टाइप कीजिए (सिर्फ़ जवाब)",
    typedNotUnderstood: "यह जवाब समझ नहीं आया। सिर्फ़ जवाब टाइप कीजिए। विकल्प वाले सवाल में कोई एक विकल्प लिखिए।",
  },
  en: {
    chooseLanguage: "Or choose your language",
    listeningForName: "Say your name and we will detect your language.",
    heardName: "You said",
    languageIs: "Is your language English?",
    yes: "Yes",
    no: "No",
    questionOf: (index, total) => `Question ${index} / ${total}`,
    review: "Review",
    restart: "Start over",
    heard: "Heard",
    understood: "Understood",
    confirmQuestion: "Is this correct?",
    skip: "Skip this question (it will stay incomplete)",
    keepPrevious: "Keep the previous answer",
    typeInstead: "Type instead if the voice does not work",
    send: "Send",
    speak: "Tap to speak",
    stop: "Stop",
    replay: "Hear the question again",
    speaking: "Listen to the question…",
    starting: "Starting the microphone…",
    listening: "Listening, please speak now",
    understanding: "Understanding…",
    typed: "typed",
    incomplete: "Incomplete",
    change: "Change",
    print: "Print / Save as PDF",
    notSubmitted: "Print the form, sign it and hand it over at the counter. It has not been submitted anywhere.",
    originalForm: "Original form",
    translatedForm: "Translation in your language",
    waitingForYes: "Waiting for your “yes”",
    answerGoesHere: "Your answer will appear here",
    translationTab: "Your language",
    steps: ["Language", "Form", "Questions", "Review"],
    micErrors: {
      "no-speech": "No speech was heard. Press the microphone and try again.",
      "not-allowed": "Please allow the microphone.",
      "audio-capture": "No microphone was found.",
      network: "The speech service could not be reached. You can type instead.",
      "service-not-allowed": "Speech recognition is not available. You can type instead.",
      "language-not-supported": "This browser does not support this language. You can type instead.",
      unsupported: "The microphone is not available in this browser. Open localhost:3000.",
      unknown: "Something went wrong. Please try again.",
    },
    llmError: "The answer-reading service could not be reached. Please try again.",
    keyNotSet: "The speech-to-text key is not set. You can still answer by typing with your keyboard.",
    pickLanguage: "Choose your language.",
    typeAnswer: "Type your answer here (just the answer)",
    typedNotUnderstood: "That answer could not be read. Type just the answer. If the question lists options, type one of them.",
  },
  gu: {
    chooseLanguage: "અથવા તમારી ભાષા પસંદ કરો",
    listeningForName: "તમારું નામ બોલો, અમે તમારી ભાષા ઓળખીશું.",
    heardName: "તમે કહ્યું",
    languageIs: "શું તમારી ભાષા ગુજરાતી છે?",
    yes: "હા",
    no: "ના",
    questionOf: (index, total) => `પ્રશ્ન ${index} / ${total}`,
    review: "તપાસ",
    restart: "ફરી શરૂ કરો",
    heard: "તમે કહ્યું",
    understood: "અમે સમજ્યા",
    confirmQuestion: "શું આ સાચું છે?",
    skip: "આ પ્રશ્ન છોડો (અધૂરો રહેશે)",
    keepPrevious: "જૂનો જવાબ રહેવા દો",
    typeInstead: "અવાજ ન ચાલે તો ટાઇપ કરો",
    send: "મોકલો",
    speak: "બોલવા માટે દબાવો",
    stop: "રોકો",
    replay: "પ્રશ્ન ફરી સાંભળો",
    speaking: "પ્રશ્ન સાંભળો…",
    starting: "માઇક ચાલુ થઈ રહ્યું છે…",
    listening: "સાંભળી રહ્યા છીએ, હવે બોલો",
    understanding: "સમજી રહ્યા છીએ…",
    typed: "ટાઇપ કર્યું",
    incomplete: "અધૂરું",
    change: "બદલો",
    print: "પ્રિન્ટ કરો / PDF સાચવો",
    notSubmitted: "ફોર્મ પ્રિન્ટ કરો, સહી કરો અને કાઉન્ટર પર આપો. તે ક્યાંય જમા થયું નથી.",
    originalForm: "મૂળ ફોર્મ",
    translatedForm: "તમારી ભાષામાં અનુવાદ",
    waitingForYes: "તમારી “હા” ની રાહ",
    answerGoesHere: "તમારો જવાબ અહીં આવશે",
    translationTab: "તમારી ભાષા",
    steps: ["ભાષા", "ફોર્મ", "પ્રશ્નો", "તપાસ"],
    micErrors: {
      "no-speech": "અવાજ સંભળાયો નહીં. માઇક દબાવીને ફરી બોલો.",
      "not-allowed": "કૃપા કરીને માઇકની પરવાનગી આપો.",
      "audio-capture": "માઇક મળ્યું નહીં.",
      network: "અવાજ ઓળખ સેવા સાથે સંપર્ક થયો નહીં. તમે ટાઇપ કરી શકો છો.",
      "service-not-allowed": "અવાજ ઓળખ ચાલુ નથી. તમે ટાઇપ કરી શકો છો.",
      "language-not-supported": "આ બ્રાઉઝરમાં આ ભાષા ચાલતી નથી. તમે ટાઇપ કરી શકો છો.",
      unsupported: "આ બ્રાઉઝરમાં માઇક ઉપલબ્ધ નથી. localhost:3000 ખોલો.",
      unknown: "કંઈક ખોટું થયું. ફરી પ્રયાસ કરો.",
    },
    llmError: "જવાબ સમજતી સેવા સાથે સંપર્ક થયો નહીં. ફરી પ્રયાસ કરો.",
    keyNotSet: "અવાજ ઓળખ (speech-to-text) ની key સેટ નથી. તમે કીબોર્ડથી ટાઇપ કરીને જવાબ આપી શકો છો.",
    pickLanguage: "તમારી ભાષા પસંદ કરો.",
    typeAnswer: "તમારો જવાબ અહીં ટાઇપ કરો (ફક્ત જવાબ)",
    typedNotUnderstood: "આ જવાબ સમજાયો નહીં. ફક્ત જવાબ ટાઇપ કરો. વિકલ્પવાળા પ્રશ્નમાં કોઈ એક વિકલ્પ લખો.",
  },
};

/** The text of a spoken prompt, which is also shown on screen. */
export function promptText(key: keyof typeof prompts, lang: Lang): string {
  return prompts[key][lang];
}
