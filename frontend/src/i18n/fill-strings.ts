/** Screen text for the filling screen, in each language. */
import type { DocumentType } from "@/lib/api/types";
import type { Lang } from "./languages";

export interface FillStrings {
  questionOf: (index: number, total: number) => string;
  yourLanguage: string;
  officialForm: string;
  printedIn: (language: string) => string;
  changeForm: string;
  viewSingle: string;
  viewSplit: string;
  listening: string;
  heard: string;
  confirmQuestion: string;
  yes: string;
  no: string;
  skip: string;
  back: string;
  typeHere: string;
  send: string;
  allDone: string;
  allDoneHint: string;
  download: string;
  tapToEdit: string;
  pause: string;
  resume: string;
  paused: string;
  card: {
    button: (names: string) => string;
    /** Under the check, and while one box is being changed. */
    fix: string;
    kept: string;
    recommended: string;
    names: Record<DocumentType, string>;
    title: string;
    /** What happens to the photo, shown before anything is chosen. */
    consent: string;
    choose: string;
    read: string;
    cancel: string;
    /** Shown while the values read from the card wait for a yes or no. */
    check: string;
  };
}

export const FILL_STRINGS: Record<Lang, FillStrings> = {
  hi: {
    questionOf: (i, n) => `सवाल ${i} / ${n}`,
    yourLanguage: "आपकी भाषा",
    officialForm: "आधिकारिक फ़ॉर्म",
    printedIn: (l) => `${l} में छपेगा`,
    changeForm: "फ़ॉर्म बदलें",
    viewSingle: "एक फ़ॉर्म",
    viewSplit: "साथ-साथ देखें",
    listening: "सुन रहे हैं… बोलिए",
    heard: "आपने कहा",
    confirmQuestion: "क्या यह सही है?",
    yes: "हाँ",
    no: "नहीं",
    skip: "छोड़ें",
    back: "पीछे",
    typeHere: "या यहाँ टाइप करें",
    send: "भेजें",
    allDone: "सारे जवाब पूरे हुए",
    allDoneHint: "फ़ॉर्म जाँचिए। किसी भी खाने पर दबाकर बदल सकते हैं।",
    download: "PDF डाउनलोड करें",
    tapToEdit: "किसी भी खाने पर दबाकर बदलें",
    pause: "रोकें",
    resume: "जारी रखें",
    paused: "रुका हुआ है",
    card: {button: (names: string) => `${names} से भरें`, title: "दस्तावेज़ से फ़ॉर्म भरें", consent: "आपके दस्तावेज़ की फोटो पढ़ने के लिए OpenAI को भेजी जाएगी। हम उसे सहेजते नहीं हैं।", choose: "फोटो चुनें (आगे, और चाहें तो पीछे)", read: "दस्तावेज़ पढ़ें", cancel: "रद्द करें", check: "दस्तावेज़ से भरी जानकारी जाँचिए", fix: "कुछ गलत हो तो उस खाने पर टैप कीजिए।", kept: "दस्तावेज़ की बाकी जानकारी सुरक्षित है।", recommended: "सुझाया गया", names: { aadhaar: "आधार", pan: "पैन", driving_licence: "ड्राइविंग लाइसेंस", voter_id: "वोटर आईडी", passport: "पासपोर्ट" }},
  },
  en: {
    questionOf: (i, n) => `Question ${i} of ${n}`,
    yourLanguage: "Your language",
    officialForm: "Official form",
    printedIn: (l) => `Printed in ${l}`,
    changeForm: "Change form",
    viewSingle: "Single form",
    viewSplit: "Side by side",
    listening: "Listening… please speak",
    heard: "You said",
    confirmQuestion: "Is this correct?",
    yes: "Yes",
    no: "No",
    skip: "Skip",
    back: "Back",
    typeHere: "Or type here",
    send: "Send",
    allDone: "All answers captured",
    allDoneHint: "Check the form. Tap any box to change it.",
    download: "Download PDF",
    tapToEdit: "Tap any box to change it",
    pause: "Pause",
    resume: "Resume",
    paused: "Paused",
    card: {button: (names: string) => `Fill from ${names}`, title: "Fill the form from your document", consent: "Your document photo is sent to OpenAI to be read. We do not save it.", choose: "Choose photos (front, and back if you like)", read: "Read document", cancel: "Cancel", check: "Check what was read from your document", fix: "Something wrong? Tap that box to fix it.", kept: "The rest of your document details are kept.", recommended: "Recommended", names: { aadhaar: "Aadhaar", pan: "PAN", driving_licence: "Driving licence", voter_id: "Voter ID", passport: "Passport" }},
  },
  gu: {
    questionOf: (i, n) => `પ્રશ્ન ${i} / ${n}`,
    yourLanguage: "તમારી ભાષા",
    officialForm: "સત્તાવાર ફોર્મ",
    printedIn: (l) => `${l} માં છપાશે`,
    changeForm: "ફોર્મ બદલો",
    viewSingle: "એક ફોર્મ",
    viewSplit: "બાજુ-બાજુમાં",
    listening: "સાંભળી રહ્યા છીએ… બોલો",
    heard: "તમે કહ્યું",
    confirmQuestion: "શું આ સાચું છે?",
    yes: "હા",
    no: "ના",
    skip: "છોડો",
    back: "પાછળ",
    typeHere: "અથવા અહીં ટાઇપ કરો",
    send: "મોકલો",
    allDone: "બધા જવાબ પૂરા થયા",
    allDoneHint: "ફોર્મ તપાસો. કોઈ પણ ખાના પર દબાવીને બદલી શકો છો.",
    download: "PDF ડાઉનલોડ કરો",
    tapToEdit: "કોઈ પણ ખાના પર દબાવીને બદલો",
    pause: "થોભો",
    resume: "ચાલુ કરો",
    paused: "થોભાવેલું છે",
    card: {button: (names: string) => `${names} પરથી ભરો`, title: "દસ્તાવેજ પરથી ફોર્મ ભરો", consent: "તમારા દસ્તાવેજનો ફોટો વાંચવા માટે OpenAI ને મોકલાશે. અમે તેને સાચવતા નથી.", choose: "ફોટા પસંદ કરો (આગળ, અને ઇચ્છો તો પાછળ)", read: "દસ્તાવેજ વાંચો", cancel: "રદ કરો", check: "દસ્તાવેજ પરથી ભરેલી વિગતો તપાસો", fix: "કંઈ ખોટું હોય તો તે ખાના પર ટૅપ કરો.", kept: "દસ્તાવેજની બાકીની વિગતો સાચવેલી છે.", recommended: "ભલામણ", names: { aadhaar: "આધાર", pan: "પાન", driving_licence: "ડ્રાઇવિંગ લાઇસન્સ", voter_id: "મતદાર ઓળખપત્ર", passport: "પાસપોર્ટ" }},
  },
  mr: {
    questionOf: (i, n) => `प्रश्न ${i} / ${n}`,
    yourLanguage: "तुमची भाषा",
    officialForm: "अधिकृत फॉर्म",
    printedIn: (l) => `${l} मध्ये छापला जाईल`,
    changeForm: "फॉर्म बदला",
    viewSingle: "एक फॉर्म",
    viewSplit: "शेजारी शेजारी",
    listening: "ऐकत आहोत… बोला",
    heard: "तुम्ही म्हणालात",
    confirmQuestion: "हे बरोबर आहे का?",
    yes: "होय",
    no: "नाही",
    skip: "वगळा",
    back: "मागे",
    typeHere: "किंवा येथे टाइप करा",
    send: "पाठवा",
    allDone: "सर्व उत्तरे पूर्ण झाली",
    allDoneHint: "फॉर्म तपासा. कोणत्याही खान्यावर दाबून बदलू शकता.",
    download: "PDF डाउनलोड करा",
    tapToEdit: "कोणत्याही खान्यावर दाबून बदला",
    pause: "थांबवा",
    resume: "सुरू करा",
    paused: "थांबवले आहे",
    card: {button: (names: string) => `${names} मधून भरा`, title: "कागदपत्रावरून फॉर्म भरा", consent: "तुमच्या कागदपत्राचा फोटो वाचण्यासाठी OpenAI कडे पाठवला जातो. आम्ही तो साठवत नाही.", choose: "फोटो निवडा (पुढची बाजू, हवी असल्यास मागची)", read: "कागदपत्र वाचा", cancel: "रद्द करा", check: "कागदपत्रावरून भरलेली माहिती तपासा", fix: "काही चुकले असल्यास त्या रकान्यावर टॅप करा.", kept: "कागदपत्रातील बाकी माहिती जतन केली आहे.", recommended: "शिफारस", names: { aadhaar: "आधार", pan: "पॅन", driving_licence: "ड्रायव्हिंग लायसन्स", voter_id: "मतदार ओळखपत्र", passport: "पासपोर्ट" }},
  },
  bn: {
    questionOf: (i, n) => `প্রশ্ন ${i} / ${n}`,
    yourLanguage: "আপনার ভাষা",
    officialForm: "সরকারি ফর্ম",
    printedIn: (l) => `${l} ভাষায় ছাপা হবে`,
    changeForm: "ফর্ম বদলান",
    viewSingle: "একটি ফর্ম",
    viewSplit: "পাশাপাশি",
    listening: "শুনছি… বলুন",
    heard: "আপনি বললেন",
    confirmQuestion: "এটা কি ঠিক?",
    yes: "হ্যাঁ",
    no: "না",
    skip: "বাদ দিন",
    back: "পিছনে",
    typeHere: "অথবা এখানে টাইপ করুন",
    send: "পাঠান",
    allDone: "সব উত্তর সম্পূর্ণ হয়েছে",
    allDoneHint: "ফর্মটি দেখে নিন। যেকোনো ঘরে চেপে বদলাতে পারেন।",
    download: "PDF ডাউনলোড করুন",
    tapToEdit: "যেকোনো ঘরে চেপে বদলান",
    pause: "থামান",
    resume: "চালু করুন",
    paused: "থামানো আছে",
    card: {button: (names: string) => `${names} থেকে ভরুন`, title: "নথি থেকে ফর্ম পূরণ করুন", consent: "আপনার নথির ছবি পড়ার জন্য OpenAI-এর কাছে পাঠানো হয়। আমরা তা সংরক্ষণ করি না।", choose: "ছবি বাছুন (সামনে, চাইলে পিছনেও)", read: "নথি পড়ুন", cancel: "বাতিল", check: "নথি থেকে পড়া তথ্য দেখে নিন", fix: "কিছু ভুল থাকলে সেই ঘরে ট্যাপ করুন।", kept: "নথির বাকি তথ্য রাখা আছে।", recommended: "প্রস্তাবিত", names: { aadhaar: "আধার", pan: "প্যান", driving_licence: "ড্রাইভিং লাইসেন্স", voter_id: "ভোটার আইডি", passport: "পাসপোর্ট" }},
  },
  kn: {
    questionOf: (i, n) => `ಪ್ರಶ್ನೆ ${i} / ${n}`,
    yourLanguage: "ನಿಮ್ಮ ಭಾಷೆ",
    officialForm: "ಅಧಿಕೃತ ಫಾರ್ಮ್",
    printedIn: (l) => `${l} ಭಾಷೆಯಲ್ಲಿ ಮುದ್ರಣವಾಗುತ್ತದೆ`,
    changeForm: "ಫಾರ್ಮ್ ಬದಲಿಸಿ",
    viewSingle: "ಒಂದು ಫಾರ್ಮ್",
    viewSplit: "ಅಕ್ಕಪಕ್ಕದಲ್ಲಿ",
    listening: "ಕೇಳುತ್ತಿದ್ದೇವೆ… ಮಾತನಾಡಿ",
    heard: "ನೀವು ಹೇಳಿದ್ದು",
    confirmQuestion: "ಇದು ಸರಿಯೇ?",
    yes: "ಹೌದು",
    no: "ಇಲ್ಲ",
    skip: "ಬಿಡಿ",
    back: "ಹಿಂದೆ",
    typeHere: "ಅಥವಾ ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ",
    send: "ಕಳುಹಿಸಿ",
    allDone: "ಎಲ್ಲ ಉತ್ತರಗಳು ಪೂರ್ಣಗೊಂಡಿವೆ",
    allDoneHint: "ಫಾರ್ಮ್ ಪರಿಶೀಲಿಸಿ. ಯಾವುದೇ ಪೆಟ್ಟಿಗೆಯನ್ನು ಒತ್ತಿ ಬದಲಿಸಬಹುದು.",
    download: "PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ",
    tapToEdit: "ಯಾವುದೇ ಪೆಟ್ಟಿಗೆಯನ್ನು ಒತ್ತಿ ಬದಲಿಸಿ",
    pause: "ನಿಲ್ಲಿಸಿ",
    resume: "ಮುಂದುವರಿಸಿ",
    paused: "ನಿಲ್ಲಿಸಲಾಗಿದೆ",
    card: {button: (names: string) => `${names} ನಿಂದ ತುಂಬಿ`, title: "ದಾಖಲೆಯಿಂದ ಫಾರ್ಮ್ ತುಂಬಿ", consent: "ನಿಮ್ಮ ದಾಖಲೆಯ ಫೋಟೋವನ್ನು ಓದಲು OpenAI ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ನಾವು ಅದನ್ನು ಉಳಿಸುವುದಿಲ್ಲ.", choose: "ಫೋಟೋ ಆರಿಸಿ (ಮುಂಭಾಗ, ಬೇಕಿದ್ದರೆ ಹಿಂಭಾಗ)", read: "ದಾಖಲೆ ಓದಿ", cancel: "ರದ್ದುಮಾಡಿ", check: "ದಾಖಲೆಯಿಂದ ಓದಿದ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ", fix: "ಏನಾದರೂ ತಪ್ಪಿದ್ದರೆ ಆ ಬಾಕ್ಸ್ ಟ್ಯಾಪ್ ಮಾಡಿ.", kept: "ದಾಖಲೆಯ ಉಳಿದ ವಿವರಗಳನ್ನು ಉಳಿಸಿಕೊಳ್ಳಲಾಗಿದೆ.", recommended: "ಶಿಫಾರಸು", names: { aadhaar: "ಆಧಾರ್", pan: "ಪ್ಯಾನ್", driving_licence: "ಚಾಲನಾ ಪರವಾನಗಿ", voter_id: "ಮತದಾರರ ಗುರುತಿನ ಚೀಟಿ", passport: "ಪಾಸ್‌ಪೋರ್ಟ್" }},
  },
};
