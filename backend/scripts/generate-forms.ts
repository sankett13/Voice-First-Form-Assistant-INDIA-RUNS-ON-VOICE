/**
 * One-off bootstrap: writes forms/<formId>/<lang>.json for the three sample forms.
 *
 *   npm run forms:generate
 *
 * The JSON files are the source of truth at run time. Once real forms are supplied they are
 * written (or converted from PDF) straight into that folder, and this script is not needed.
 * It exists so the HTML of the three sample variants, and the ids that tie each question to
 * a place in it, are produced consistently instead of by hand.
 */
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_DOCUMENTS, type DocumentType } from "../src/domain/documents";
import type { FieldDefinition, FormVariant } from "../src/domain/form-schema";
import { LANGUAGES, type Lang } from "../src/domain/languages";
import { EXTRA_KEYWORDS, translate, type ExtraLang } from "./form-translations";

/** Hindi, English and Gujarati are written inline. Marathi, Bengali and Kannada come from form-translations.ts. */
type L = Record<"hi" | "en" | "gu", string>;

function t(text: L, lang: Lang): string {
  return lang === "hi" || lang === "en" || lang === "gu" ? text[lang] : translate(text.en, lang as ExtraLang);
}

interface FieldSpec {
  id: string;
  type: FieldDefinition["type"];
  /** Width on a six-column grid. */
  cols: 2 | 3 | 4 | 6;
  label: L;
  question: L;
  help: L;
  expected: string;
  instructions: string;
  examples: { said: string; value: string }[];
  edgeCases: string[];
  convert: FieldDefinition["convert"];
  options?: { id: string; label: L }[];
  /** Number of boxes drawn, for digit fields. */
  boxes?: number;
  group?: number;
  sensitive?: boolean;
  mask?: boolean;
  /** Fields sharing this are asked in one question. */
  askGroup?: string;
  optional?: boolean;
  /** Fields this answer may also fill. */
  alsoFills?: string[];
  /** Printed on an identity document. */
  fromCard?: boolean;
}

const NAME_RULES = {
  expected: "A person's name: first name, optional middle name, and surname, as the person would say it.",
  instructions:
    "Keep only the name; drop filler such as 'my name is'. Keep every part in the order spoken. " +
    "'value' is the name written in the applicant's language script. 'formValue' is the same name " +
    "transliterated sound by sound into the form language script, keeping every syllable. Never translate " +
    "the meaning of a name and never invent text.",
  edgeCases: [
    "Titles such as Shri, Smt, Kumari, Mr or Mrs are not part of the name; drop them.",
    "If the person spells the whole name letter by letter, join the letters into one name.",
    "Letters that cover only part of a name just said (for example 'Muhammad, M-E-D') show how that part is spelled: apply them inside that name. Never replace the name with only those letters.",
    "If the answer contains no name (for example 'I do not know'), report unclear.",
  ],
};

const applicantName: FieldSpec = {
  fromCard: true,
  id: "applicant_name",
  type: "person_name",
  cols: 4,
  label: { hi: "आवेदक का पूरा नाम", en: "Full name of applicant", gu: "અરજદારનું પૂરું નામ" },
  question: {
    hi: "कृपया अपना पूरा नाम बताइए, जैसा आपके आधार कार्ड पर लिखा है।",
    en: "Please tell me your full name, the way it is written on your Aadhaar card.",
    gu: "કૃપા કરીને તમારું પૂરું નામ કહો, જેમ તમારા આધાર કાર્ડ પર લખેલું છે.",
  },
  help: { hi: "आधार कार्ड के अनुसार नाम बोलिए।", en: "Say the name as it appears on your Aadhaar card.", gu: "આધાર કાર્ડ પ્રમાણે નામ બોલો." },
  ...NAME_RULES,
  examples: [
    { said: "मेरा नाम रमेश कुमार शर्मा है", value: "रमेश कुमार शर्मा" },
    { said: "my name is Hitesh Patel", value: "Hitesh Patel" },
  ],
  convert: "transliterate",
};

/** For forms with separate boxes: one question for the whole name, split over three fields. */
const namePart = (id: string, label: L, optional: boolean): FieldSpec => ({
  ...applicantName,
  id,
  cols: 2,
  label,
  help: { hi: "पहला नाम, बीच का नाम और उपनाम बोलिए।", en: "Say your first name, middle name and last name.", gu: "તમારું પ્રથમ નામ, વચલું નામ અને અટક કહો." },
  expected: "One part of the applicant's name.",
  instructions:
    "The question collects the whole name, split over the first_name, middle_name and last_name fields: return one entry for every part that was said. " +
    "In the usual spoken order the first word is the first name, the last word is the last name (surname) and anything between is the middle name. " +
    "If they say which part is which, or give the surname first, follow that. 'value' is that part in the applicant's language script, " +
    "'formValue' the same part transliterated sound by sound into the form language script. When correcting, return every part again.",
  examples: [],
  askGroup: "applicant_name",
  optional,
});

const splitName = [
  namePart("first_name", { hi: "पहला नाम", en: "First name", gu: "પ્રથમ નામ" }, false),
  namePart("middle_name", { hi: "बीच का नाम", en: "Middle name", gu: "વચલું નામ" }, true),
  namePart("last_name", { hi: "उपनाम", en: "Last name", gu: "અટક" }, true),
];

const fatherName: FieldSpec = {
  fromCard: true,
  id: "father_name",
  type: "person_name",
  cols: 4,
  label: { hi: "पिता / पति का नाम", en: "Father's / husband's name", gu: "પિતા / પતિનું નામ" },
  question: {
    hi: "अब बताइए, आपके पिता या पति का पूरा नाम क्या है?",
    en: "Now, what is your father's or husband's full name?",
    gu: "હવે કહો, તમારા પિતા અથવા પતિનું પૂરું નામ શું છે?",
  },
  help: { hi: "पिता का नाम, या विवाहित महिलाओं के लिए पति का नाम।", en: "Your father's name, or your husband's name if you are married.", gu: "પિતાનું નામ, અથવા પરિણીત મહિલાઓ માટે પતિનું નામ." },
  ...NAME_RULES,
  examples: [{ said: "मेरे पिता जी का नाम सुरेश कुमार शर्मा है", value: "सुरेश कुमार शर्मा" }],
  convert: "transliterate",
};

const dob: FieldSpec = {
  fromCard: true,
  id: "dob",
  type: "date",
  cols: 2,
  label: { hi: "जन्म तिथि", en: "Date of birth", gu: "જન્મ તારીખ" },
  question: {
    hi: "आपकी जन्म तिथि क्या है? आप ऐसे बोल सकते हैं: पंद्रह अगस्त उन्नीस सौ पचासी।",
    en: "What is your date of birth? You can say it like: fifteenth of August, nineteen eighty-five.",
    gu: "તમારી જન્મ તારીખ શું છે? તમે આ રીતે કહી શકો: પંદર ઑગસ્ટ ઓગણીસો પંચાસી.",
  },
  help: { hi: "दिन, महीना और साल, तीनों बोलिए।", en: "Say the day, the month and the year.", gu: "દિવસ, મહિનો અને વર્ષ ત્રણેય કહો." },
  expected: "A real calendar date in the past: day, month and four-digit year.",
  instructions:
    "'value' is the date as DD/MM/YYYY using ASCII digits (convert spoken numbers, month names and Indian-language numerals (Devanagari, Gujarati, Bengali, Kannada)). " +
    "If the day, month or year is missing or unclear, report unclear; never guess a part of the date.",
  examples: [
    { said: "पंद्रह अगस्त उन्नीस सौ पचासी", value: "15/08/1985" },
    { said: "3rd March 1999", value: "03/03/1999" },
  ],
  edgeCases: [
    "A two-digit year such as 85 means 1985 for an adult applicant; if that is ambiguous, report unclear.",
    "'Fifteen eight eighty five' is day 15, month 8, year 1985.",
    "Dates in the future are not valid; report unclear.",
  ],
  convert: "normalize",
};

const gender: FieldSpec = {
  fromCard: true,
  id: "gender",
  type: "choice",
  cols: 2,
  label: { hi: "लिंग", en: "Gender", gu: "જાતિ" },
  question: {
    hi: "आपका लिंग क्या है? पुरुष, महिला या अन्य?",
    en: "What is your gender? Male, female or other?",
    gu: "તમારી જાતિ શું છે? પુરુષ, સ્ત્રી કે અન્ય?",
  },
  help: { hi: "पुरुष, महिला या अन्य में से एक बोलिए।", en: "Say one of: male, female, other.", gu: "પુરુષ, સ્ત્રી કે અન્યમાંથી એક કહો." },
  expected: "One of the listed options.",
  instructions: "Set 'optionId' to the id of the one option the person chose, in any language. If none or several are chosen, report unclear.",
  examples: [{ said: "महिला", value: "female" }],
  edgeCases: ["'Man', 'boy' and 'purush' mean male; 'woman', 'lady' and 'stri' mean female."],
  options: [
    { id: "male", label: { hi: "पुरुष", en: "Male", gu: "પુરુષ" } },
    { id: "female", label: { hi: "महिला", en: "Female", gu: "સ્ત્રી" } },
    { id: "other", label: { hi: "अन्य", en: "Other", gu: "અન્ય" } },
  ],
  convert: "map",
};

const mobile: FieldSpec = {
  id: "mobile",
  type: "mobile",
  cols: 4,
  label: { hi: "मोबाइल नंबर", en: "Mobile number", gu: "મોબાઇલ નંબર" },
  question: {
    hi: "आपका मोबाइल नंबर क्या है? एक-एक अंक आराम से बोलिए।",
    en: "What is your mobile number? Please say it digit by digit, slowly.",
    gu: "તમારો મોબાઇલ નંબર શું છે? એક-એક અંક ધીમેથી કહો.",
  },
  help: { hi: "दस अंकों का नंबर बोलिए।", en: "Say all ten digits.", gu: "દસ અંકનો નંબર કહો." },
  expected: "A ten-digit Indian mobile number starting with 6, 7, 8 or 9.",
  instructions:
    "'digits' is the number as ASCII digits with no spaces. Convert spoken digit words and Indian-language numerals (Devanagari, Gujarati, Bengali, Kannada). " +
    "Expand 'double five' to 55 and 'triple seven' to 777. Drop a leading +91 or 0. Never add, drop or guess a digit.",
  examples: [
    { said: "नौ आठ सात छह पांच चार तीन दो एक शून्य", value: "9876543210" },
    { said: "plus nine one, nine double eight, one two three four five six", value: "9888123456" },
  ],
  edgeCases: ["If fewer or more than ten digits were said, return exactly what was heard; the checker will reject it."],
  convert: "normalize",
  boxes: 10,
};

const aadhaar: FieldSpec = {
  fromCard: true,
  id: "aadhaar",
  type: "aadhaar",
  cols: 6,
  label: { hi: "आधार संख्या", en: "Aadhaar number", gu: "આધાર નંબર" },
  question: {
    hi: "अपना बारह अंकों का आधार नंबर बताइए। चार-चार अंक करके बोल सकते हैं।",
    en: "Please say your twelve-digit Aadhaar number. You can say it four digits at a time.",
    gu: "તમારો બાર અંકનો આધાર નંબર કહો. ચાર-ચાર અંક કરીને કહી શકો છો.",
  },
  help: { hi: "बारह अंक, चार-चार के समूह में।", en: "Twelve digits, in groups of four.", gu: "બાર અંક, ચાર-ચારના જૂથમાં." },
  expected: "A twelve-digit Aadhaar number.",
  instructions:
    "'digits' is the number as 12 ASCII digits with no spaces. Convert spoken digit words and Indian-language numerals (Devanagari, Gujarati, Bengali, Kannada). " +
    "Never add, drop or guess a digit; if you are unsure of any digit, report unclear.",
  examples: [{ said: "चार आठ दो एक, नौ शून्य तीन सात, पांच पांच एक छह", value: "482190375516" }],
  edgeCases: ["Groups of four may be separated by pauses or the word 'then'; join them in order."],
  convert: "normalize",
  boxes: 12,
  group: 4,
  sensitive: true,
  mask: true,
};

const address: FieldSpec = {
  fromCard: true,
  id: "address",
  type: "address",
  cols: 6,
  label: { hi: "वर्तमान पता", en: "Present address", gu: "હાલનું સરનામું" },
  question: {
    hi: "आप अभी कहाँ रहते हैं? मकान नंबर, सोसायटी या गली और इलाके के साथ पूरा पता बताइए।",
    en: "Where do you live now? Please give the full address: house number, society or street, and area.",
    gu: "તમે હાલ ક્યાં રહો છો? મકાન નંબર, સોસાયટી કે શેરી અને વિસ્તાર સાથે પૂરું સરનામું કહો.",
  },
  alsoFills: ["district", "pin"],
  help: {
    hi: "मकान नंबर, सोसायटी, इलाका। आप जिला और पिन कोड भी बता सकते हैं।",
    en: "House number, society, area. You can add the district and PIN code.",
    gu: "મકાન નંબર, સોસાયટી, વિસ્તાર. તમે જિલ્લો અને પિન કોડ પણ કહી શકો છો.",
  },
  expected: "A street address: house or flat number, society or street, and locality. The district and PIN code have their own boxes.",
  instructions:
    "Keep the address as spoken; drop filler such as 'I live at'. 'value' is the address in the applicant's language script. " +
    "'formValue' is the same address transliterated sound by sound into the form language script. Keep numbers as digits. " +
    "Address words (Nagar, Society, Chowk, Road, Near, Opposite) are transliterated, never translated. Keep the city or village in the address. Leave out the PIN code and any 'district ...' phrase; they have their own boxes.",
  examples: [{ said: "बारह गांधी नगर सोसायटी नवरंगपुरा", value: "12, गांधी नगर सोसायटी, नवरंगपुरा" }],
  edgeCases: ["If only a city or village is given with no street or area, still accept it.", "Read-outs like 'near the temple' are part of the address."],
  convert: "transliterate",
};

const district: FieldSpec = {
  fromCard: true,
  id: "district",
  type: "text",
  cols: 3,
  label: { hi: "जिला", en: "District", gu: "જિલ્લો" },
  question: { hi: "आपका जिला कौन सा है?", en: "Which district do you live in?", gu: "તમારો જિલ્લો કયો છે?" },
  help: { hi: "जिले का नाम बोलिए।", en: "Say the name of your district.", gu: "જિલ્લાનું નામ કહો." },
  expected: "The name of an Indian district.",
  instructions:
    "'value' is the district name in the applicant's language script, 'formValue' the same name transliterated sound by sound into the form language script. " +
    "Never translate it. If they name an area, village or city instead of a district, give the district it lies in when you are sure " +
    "(it is read back for them to confirm). If you are not sure, use needs_clarification and ask for the district.",
  examples: [{ said: "अहमदाबाद", value: "अहमदाबाद" }],
  edgeCases: ["Drop filler such as 'my district is' or 'district'."],
  convert: "transliterate",
};

const pin: FieldSpec = {
  fromCard: true,
  id: "pin",
  type: "pin",
  cols: 3,
  label: { hi: "पिन कोड", en: "PIN code", gu: "પિન કોડ" },
  question: { hi: "आपका पिन कोड क्या है?", en: "What is your PIN code?", gu: "તમારો પિન કોડ શું છે?" },
  help: { hi: "छह अंकों का पिन कोड।", en: "The six-digit PIN code.", gu: "છ અંકનો પિન કોડ." },
  expected: "A six-digit Indian postal PIN code.",
  instructions: "'digits' is the PIN as six ASCII digits with no spaces. Convert spoken digit words and numerals. Never add, drop or guess a digit.",
  examples: [{ said: "तीन आठ शून्य शून्य शून्य नौ", value: "380009" }],
  edgeCases: ["If the person says it in groups, such as 'three eight zero, zero zero nine', join the groups."],
  convert: "normalize",
  boxes: 6,
};

const annualIncome = (label: L): FieldSpec => ({
  id: "annual_income",
  type: "amount",
  cols: 3,
  label,
  question: {
    hi: "आपकी सालाना आमदनी कितनी है? रुपयों में बताइए।",
    en: "What is your yearly income? Please say it in rupees.",
    gu: "તમારી વાર્ષિક આવક કેટલી છે? રૂપિયામાં કહો.",
  },
  help: { hi: "पूरे साल की कुल आमदनी, रुपयों में।", en: "Your total income for the whole year, in rupees.", gu: "આખા વર્ષની કુલ આવક, રૂપિયામાં." },
  expected: "A yearly amount of money in rupees.",
  instructions:
    "'number' is the amount as a plain number of rupees. Convert lakh, crore, hazaar and 'dedh' (1.5) forms. " +
    "If the person gives a monthly amount, report unclear and do not multiply it yourself.",
  examples: [
    { said: "डेढ़ लाख", value: "150000" },
    { said: "two lakh twenty thousand", value: "220000" },
  ],
  edgeCases: ["'Ek lakh bees hazaar' is 120000.", "If no amount is given, report unclear."],
  convert: "normalize",
});

const years: FieldSpec = {
  id: "years",
  type: "text",
  cols: 3,
  label: { hi: "इस पते पर निवास (वर्ष)", en: "Years at this address", gu: "આ સરનામે નિવાસ (વર્ષ)" },
  question: {
    hi: "आप इस पते पर कितने साल से रह रहे हैं?",
    en: "How many years have you lived at this address?",
    gu: "તમે આ સરનામે કેટલા વર્ષથી રહો છો?",
  },
  help: { hi: "सालों की संख्या बोलिए।", en: "Say the number of years.", gu: "વર્ષોની સંખ્યા કહો." },
  expected: "A whole number of years.",
  instructions:
    "'value' is the number of years followed by the word for years in the applicant's language, for example '12 वर्ष' or '12 years'. " +
    "'formValue' is the same, using the word for years in the form language. Use ASCII digits.",
  examples: [{ said: "बारह साल", value: "12 वर्ष" }],
  edgeCases: ["'Since birth' or 'janm se' is not a number of years; report unclear."],
  convert: "translate",
};

const purpose: FieldSpec = {
  id: "purpose",
  type: "choice",
  cols: 3,
  label: { hi: "प्रमाणपत्र का उद्देश्य", en: "Purpose of certificate", gu: "પ્રમાણપત્રનો હેતુ" },
  question: {
    hi: "आपको यह प्रमाणपत्र किस काम के लिए चाहिए? शिक्षा, नौकरी या कुछ और?",
    en: "What do you need this certificate for? Education, a job, or something else?",
    gu: "તમને આ પ્રમાણપત્ર શેના માટે જોઈએ છે? શિક્ષણ, નોકરી કે બીજું કંઈ?",
  },
  help: { hi: "शिक्षा, नौकरी या अन्य।", en: "Education, employment or other.", gu: "શિક્ષણ, નોકરી કે અન્ય." },
  expected: "One of the listed options.",
  instructions: "Set 'optionId' to the id of the one option that fits the stated purpose. If none or several fit, report unclear.",
  examples: [{ said: "बच्चे के एडमिशन के लिए", value: "education" }],
  edgeCases: ["Admission, school, college and scholarship are 'education'. Anything not clearly education or a job is 'other'."],
  options: [
    { id: "education", label: { hi: "शिक्षा", en: "Education", gu: "શિક્ષણ" } },
    { id: "job", label: { hi: "नौकरी", en: "Employment", gu: "નોકરી" } },
    { id: "other", label: { hi: "अन्य", en: "Other", gu: "અન્ય" } },
  ],
  convert: "map",
};

const occupation: FieldSpec = {
  id: "occupation",
  type: "choice",
  cols: 3,
  label: { hi: "व्यवसाय", en: "Occupation", gu: "વ્યવસાય" },
  question: {
    hi: "आप क्या काम करते हैं? किसान, मज़दूर, व्यापार या नौकरी?",
    en: "What work do you do? Farmer, labourer, business or a salaried job?",
    gu: "તમે શું કામ કરો છો? ખેડૂત, મજૂર, વેપાર કે નોકરી?",
  },
  help: { hi: "चारों में से एक बोलिए।", en: "Say one of the four.", gu: "ચારમાંથી એક કહો." },
  expected: "One of the listed options.",
  instructions: "Set 'optionId' to the id of the one option that best matches the work described. If it fits none, or fits several equally, report unclear.",
  examples: [{ said: "मैं खेती करता हूँ", value: "farmer" }],
  edgeCases: ["Shopkeeper, trader and self-employed are 'business'. Government or private employee is 'service'."],
  options: [
    { id: "farmer", label: { hi: "किसान", en: "Farmer", gu: "ખેડૂત" } },
    { id: "labourer", label: { hi: "मज़दूर", en: "Labourer", gu: "મજૂર" } },
    { id: "business", label: { hi: "व्यापार", en: "Business", gu: "વેપાર" } },
    { id: "service", label: { hi: "नौकरी", en: "Salaried job", gu: "નોકરી" } },
  ],
  convert: "map",
};

const course: FieldSpec = {
  id: "course",
  type: "text",
  cols: 3,
  label: { hi: "पाठ्यक्रम और वर्ष", en: "Course and year", gu: "અભ્યાસક્રમ અને વર્ષ" },
  question: {
    hi: "आप कौन सा कोर्स और किस साल में पढ़ रहे हैं?",
    en: "Which course are you studying, and in which year?",
    gu: "તમે કયો કોર્સ અને કયા વર્ષમાં ભણો છો?",
  },
  help: { hi: "कोर्स का नाम और साल, जैसे बी.कॉम प्रथम वर्ष।", en: "The course and the year, for example B.Com first year.", gu: "કોર્સનું નામ અને વર્ષ, જેમ કે બી.કોમ પ્રથમ વર્ષ." },
  expected: "A course name and the year of study.",
  instructions:
    "'value' is the course and year in the applicant's language, 'formValue' the same in the form language. Keep degree abbreviations (B.Com, B.Sc, M.A.) in the form of the target script. " +
    "Translate the year word (first, second) but keep the course name's sound.",
  examples: [{ said: "बी कॉम फर्स्ट ईयर", value: "बी.कॉम, प्रथम वर्ष" }],
  edgeCases: ["If only the course or only the year is given, report unclear."],
  convert: "translate",
};

const institution: FieldSpec = {
  id: "institution",
  type: "text",
  cols: 3,
  label: { hi: "संस्था का नाम", en: "Name of institution", gu: "સંસ્થાનું નામ" },
  question: {
    hi: "आपकी संस्था या कॉलेज का नाम क्या है?",
    en: "What is the name of your college or institution?",
    gu: "તમારી સંસ્થા કે કૉલેજનું નામ શું છે?",
  },
  help: { hi: "कॉलेज या विश्वविद्यालय का नाम।", en: "The college or university name.", gu: "કૉલેજ કે યુનિવર્સિટીનું નામ." },
  expected: "The name of a school, college or university.",
  instructions:
    "'value' is the institution name in the applicant's language script, 'formValue' the same name transliterated sound by sound into the form language script. Never replace it with a better-known institution.",
  examples: [{ said: "गुजरात यूनिवर्सिटी", value: "गुजरात विश्वविद्यालय" }],
  edgeCases: ["Drop filler such as 'I study at'."],
  convert: "transliterate",
};

interface FormSpec {
  formId: string;
  /** Documents it can be filled from, the recommended one first. Aadhaar when not given. */
  documents?: DocumentType[];
  formNo: string;
  department: L;
  authority: L;
  title: L;
  sector: L;
  about: L;
  keywords: string[];
  sections: { title: L; fields: FieldSpec[] }[];
}

const STATE: L = { hi: "राज्य सरकार", en: "State Government", gu: "રાજ્ય સરકાર" };
const REVENUE: L = { hi: "राजस्व विभाग", en: "Revenue Department", gu: "મહેસૂલ વિભાગ" };
const EDUCATION: L = { hi: "शिक्षा विभाग", en: "Education Department", gu: "શિક્ષણ વિભાગ" };

const applicantPart = (name: FieldSpec[] = [applicantName]): FormSpec["sections"][number] => ({
  title: { hi: "भाग क · आवेदक का विवरण", en: "Part A · Applicant's details", gu: "ભાગ ક · અરજદારની વિગતો" },
  fields: [...name, dob, fatherName, gender, mobile, aadhaar],
});

const addressPart = (): FormSpec["sections"][number] => ({
  title: { hi: "भाग ख · पता", en: "Part B · Address", gu: "ભાગ ખ · સરનામું" },
  fields: [address, district, pin],
});

const FORMS: FormSpec[] = [
  {
    formId: "domicile-certificate",
    formNo: "12-A",
    department: REVENUE,
    authority: STATE,
    title: { hi: "निवास प्रमाणपत्र आवेदन", en: "Domicile Certificate application", gu: "રહેઠાણ પ્રમાણપત્ર અરજી" },
    sector: { hi: "सरकारी", en: "Government", gu: "સરકારી" },
    about: { hi: "आप कहाँ रहते हैं, इसका प्रमाण", en: "Proof of where you live", gu: "તમે ક્યાં રહો છો તેનો પુરાવો" },
    keywords: ["domicile", "residence", "resident", "निवास", "निवासी", "रहेठाण", "રહેઠાણ"],
    sections: [
      applicantPart(),
      addressPart(),
      { title: { hi: "भाग ग · आवेदन का विवरण", en: "Part C · Details of request", gu: "ભાગ ગ · અરજીની વિગતો" }, fields: [years, purpose] },
    ],
  },
  {
    formId: "income-certificate",
    documents: ["aadhaar", "pan"],
    formNo: "7",
    department: REVENUE,
    authority: STATE,
    title: { hi: "आय प्रमाणपत्र आवेदन", en: "Income Certificate application", gu: "આવકના પ્રમાણપત્ર માટેની અરજી" },
    sector: { hi: "सरकारी", en: "Government", gu: "સરકારી" },
    about: { hi: "आपकी सालाना आय का प्रमाण", en: "Proof of your yearly income", gu: "તમારી વાર્ષિક આવકનો પુરાવો" },
    keywords: ["income", "आय", "आमदनी", "कमाई", "આવક"],
    sections: [
      applicantPart(),
      addressPart(),
      {
        title: { hi: "भाग ग · आय का विवरण", en: "Part C · Income details", gu: "ભાગ ગ · આવકની વિગતો" },
        fields: [occupation, annualIncome({ hi: "वार्षिक आय (₹)", en: "Annual income (₹)", gu: "વાર્ષિક આવક (₹)" })],
      },
    ],
  },
  {
    formId: "scholarship",
    formNo: "SCH-3",
    department: EDUCATION,
    authority: STATE,
    title: { hi: "छात्रवृत्ति आवेदन", en: "Scholarship application", gu: "શિષ્યવૃત્તિ અરજી" },
    sector: { hi: "शिक्षा", en: "Education", gu: "શિક્ષણ" },
    about: { hi: "पढ़ाई के लिए आर्थिक मदद", en: "Financial help for studies", gu: "અભ્યાસ માટે આર્થિક સહાય" },
    keywords: ["scholarship", "छात्रवृत्ति", "स्कॉलरशिप", "શિષ્યવૃત્તિ", "સ્કોલરશિપ"],
    sections: [
      applicantPart(splitName),
      addressPart(),
      {
        title: { hi: "भाग ग · शिक्षा का विवरण", en: "Part C · Education details", gu: "ભાગ ગ · શિક્ષણની વિગતો" },
        fields: [course, institution, annualIncome({ hi: "पारिवारिक वार्षिक आय (₹)", en: "Family annual income (₹)", gu: "કુટુંબની વાર્ષિક આવક (₹)" })],
      },
    ],
  },
];

/** Text printed on every sheet. */
const SHEET: Record<string, L> = {
  photo: { hi: "हाल का पासपोर्ट आकार का फोटो यहाँ चिपकाएँ", en: "Affix recent passport-size photograph here", gu: "તાજેતરનો પાસપોર્ટ સાઇઝ ફોટો અહીં ચોંટાડો" },
  formNo: { hi: "प्रपत्र सं.", en: "Form No.", gu: "નમૂના નં." },
  applicationNo: { hi: "आवेदन संख्या", en: "Application No.", gu: "અરજી નંબર" },
  declaration: {
    hi: "मैं घोषणा करता/करती हूँ कि ऊपर दी गई सभी जानकारी मेरी जानकारी में सही है। गलत जानकारी पाए जाने पर मेरा आवेदन रद्द किया जा सकता है।",
    en: "I declare that the information given above is true to the best of my knowledge. If any information is found to be false, my application may be rejected.",
    gu: "હું જાહેર કરું છું કે ઉપર આપેલી બધી માહિતી મારી જાણ મુજબ સાચી છે. ખોટી માહિતી જણાશે તો મારી અરજી રદ થઈ શકે છે.",
  },
  place: { hi: "स्थान", en: "Place", gu: "સ્થળ" },
  date: { hi: "दिनांक", en: "Date", gu: "તારીખ" },
  signature: { hi: "आवेदक के हस्ताक्षर / अँगूठे का निशान", en: "Signature / thumb impression of applicant", gu: "અરજદારની સહી / અંગૂઠાની છાપ" },
  officeUse: { hi: "केवल कार्यालय उपयोग के लिए", en: "For office use only", gu: "ફક્ત કચેરીના ઉપયોગ માટે" },
  receipt: { hi: "प्राप्ति संख्या", en: "Receipt No.", gu: "પાવતી નંબર" },
  remarks: { hi: "टिप्पणी", en: "Remarks", gu: "નોંધ" },
  officer: { hi: "सत्यापन अधिकारी के हस्ताक्षर", en: "Signature of verifying officer", gu: "ચકાસનાર અધિકારીની સહી" },
  notice: { hi: "नमूना: यह सरकारी फ़ॉर्म नहीं है", en: "Sample layout, not an official form", gu: "નમૂનો: આ સરકારી ફોર્મ નથી" },
};

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SEAL =
  '<svg class="fs-seal" viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3"/><path d="M32 16l4 10 10 1-8 7 3 10-9-6-9 6 3-10-8-7 10-1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

function renderCell(field: FieldSpec, number: number, lang: Lang, labels: Record<string, string>): string {
  const htmlId = `f-${field.id}`;
  let value: string;
  if (field.boxes) {
    const boxes = Array.from({ length: field.boxes }, () => '<span class="fs-box"></span>').join("");
    const group = field.group ? ` data-group="${field.group}"` : "";
    const mask = field.mask ? ' data-mask="1"' : "";
    value = `<div class="fs-value fs-boxes" id="${htmlId}" data-field="${field.id}" data-boxes="${field.boxes}"${group}${mask}>${boxes}</div>`;
  } else {
    const prefix = field.type === "amount" ? ' data-prefix="₹"' : "";
    value = `<div class="fs-value" id="${htmlId}" data-field="${field.id}"${prefix}></div>`;
  }
  return (
    `<div class="fs-cell fs-c${field.cols}" data-cell="${field.id}">` +
    `<div class="fs-label"><span class="fs-num">${number}.</span><span class="fs-label-text">${escape(labels[field.id])}</span></div>` +
    `${value}</div>`
  );
}

function renderHtml(form: FormSpec, lang: Lang, labels: Record<string, string>): string {
  const sheet = (key: string) => escape(t(SHEET[key], lang));
  let number = 0;
  const sections = form.sections
    .map((section) => {
      const cells = section.fields.map((field) => renderCell(field, ++number, lang, labels)).join("");
      return `<section class="fs-section"><h3 class="fs-part">${escape(t(section.title, lang))}</h3><div class="fs-grid">${cells}</div></section>`;
    })
    .join("");

  return [
    `<article class="fs-sheet" lang="${lang}">`,
    `<header class="fs-head">${SEAL}`,
    `<div class="fs-head-text"><p class="fs-authority">${escape(t(form.authority, lang))}</p><p class="fs-dept">${escape(t(form.department, lang))}</p><h2 class="fs-title">${escape(t(form.title, lang))}</h2></div>`,
    `<div class="fs-photo">${sheet("photo")}</div></header>`,
    `<div class="fs-meta"><span class="fs-formno">${sheet("formNo")} ${escape(form.formNo)}</span><span class="fs-appno">${sheet("applicationNo")} <span class="fs-line"></span></span></div>`,
    sections,
    `<p class="fs-declaration">${sheet("declaration")}</p>`,
    `<div class="fs-sign"><div class="fs-sign-left"><p>${sheet("place")} <span class="fs-line"></span></p><p>${sheet("date")} <span class="fs-line"></span></p></div>`,
    `<div class="fs-sign-right"><div class="fs-sign-box"></div><p>${sheet("signature")}</p></div></div>`,
    `<div class="fs-office"><p class="fs-office-title">${sheet("officeUse")}</p><div class="fs-office-grid"><div>${sheet("receipt")}<div class="fs-box-line"></div></div><div>${sheet("remarks")}<div class="fs-box-line"></div></div></div><p class="fs-officer">${sheet("officer")}</p></div>`,
    `<p class="fs-notice">${sheet("notice")}</p>`,
    `</article>`,
  ].join("\n");
}

function toVariant(form: FormSpec, lang: Lang): FormVariant {
  const specs = form.sections.flatMap((section, index) => section.fields.map((field) => ({ field, section: section.title.en, index })));
  const labels = Object.fromEntries(specs.map(({ field }) => [field.id, t(field.label, lang)]));
  return {
    formId: form.formId,
    language: lang,
    title: t(form.title, lang),
    sector: t(form.sector, lang),
    about: t(form.about, lang),
    keywords: [...form.keywords, ...(EXTRA_KEYWORDS[form.formId] ?? [])],
    department: t(form.department, lang),
    authority: t(form.authority, lang),
    formNo: form.formNo,
    notice: t(SHEET.notice, lang),
    documents: form.documents ?? DEFAULT_DOCUMENTS,
    html: renderHtml(form, lang, labels),
    fields: specs.map(({ field, section }) => ({
      id: field.id,
      htmlId: `f-${field.id}`,
      type: field.type,
      section,
      label: t(field.label, lang),
      question: t(field.question, lang),
      help: t(field.help, lang),
      expectedAnswer: field.expected,
      extraction: { instructions: field.instructions, examples: field.examples, edgeCases: field.edgeCases },
      convert: field.convert,
      ...(field.options ? { options: field.options.map((option) => ({ id: option.id, label: t(option.label, lang) })) } : {}),
      required: !field.optional,
      ...(field.askGroup ? { askGroup: field.askGroup } : {}),
      ...(field.alsoFills ? { alsoFills: field.alsoFills } : {}),
      ...(field.fromCard ? { fromCard: true } : {}),
      sensitive: field.sensitive ?? false,
      mask: field.mask ?? false,
    })),
  };
}

const root = path.resolve(__dirname, "..", "forms");
for (const form of FORMS) {
  for (const lang of LANGUAGES) {
    const file = path.join(root, form.formId, `${lang}.json`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(toVariant(form, lang), null, 2)}\n`, "utf8");
    console.log("wrote", path.relative(root, file));
  }
}
