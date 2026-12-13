/**
 * The conversation: a state machine that owns where each applicant is.
 *
 *   language_detect -> language_confirm -> form_language -> form_select
 *     -> asking <-> confirming (once per question) -> review
 *
 * Every method takes a session id and returns a TurnResult: the new state, what to say next
 * (text, with audio when available) and whether the browser should open the microphone after.
 * The language model only proposes values; nothing is stored until the applicant confirms.
 */
import { checkReading, digitsSaid, type FieldReading } from "../domain/answers";
import { parseFormChoice, parseLanguageName } from "../domain/choices";
import type { FormRegistry } from "../domain/form-registry";
import type { FieldDefinition, FormVariant } from "../domain/form-schema";
import { detectLanguage, LANGUAGES, type Lang } from "../domain/languages";
import { isSpelledOut, keepSpelling } from "../domain/spelling";
import { numberPrompt, promptText, readback, speakValue } from "../domain/prompts";
import type { Answer, AskUnit, Session, Stage } from "../domain/session";
import { parseYesNo } from "../domain/yes-no";
import { AppError } from "../lib/errors";
import { bestMatch } from "../lib/words";
import type { AnswerInterpreter, YesNo } from "../providers/llm/types";
import type { Capabilities, SpeechItem, SpeechService } from "./speech-service";
import type { SessionStore } from "./session-store";

/** After a language is rejected this many times, only buttons are offered. */
const MAX_LANGUAGE_REJECTIONS = 2;
/** Misunderstood turns on one question before typing or skipping is suggested. */
const FAILURES_BEFORE_HINT = 3;
/** Replies to a read-back that are neither yes nor no, before the microphone stops opening itself. */
const MAX_UNCLEAR_CONFIRMATIONS = 3;

export type RewindStep = "language" | "form_language" | "form_select";

export type Notice =
  | "no_speech"
  | "not_understood"
  | "unclear_yes_no"
  | "correct_it"
  | "more_digits"
  | "answered"
  | "card_unreadable"
  | "language_unknown"
  | "form_unavailable";

/** What the applicant sent: typed text, or a recording to transcribe. */
export interface TurnInput {
  text?: string;
  audio?: { buffer: Buffer; mimeType: string; filename?: string };
}

export interface SessionSnapshot {
  id: string;
  stage: Stage;
  lang: Lang | null;
  /** The detected language waiting to be confirmed. */
  candidateLang: Lang | null;
  /** What was heard when the applicant said their name. */
  heard: string;
  /** True once detection has failed enough that only buttons are offered. */
  manualLanguage: boolean;
  formLang: Lang | null;
  formId: string | null;
  progress: { answered: number; total: number; index: number };
  /** The question being asked. */
  current: { unitId: string; fieldIds: string[]; question: string; help: string | null } | null;
  /** An answer that was read back and awaits yes or no. */
  pending: { heard: string; answers: Record<string, Answer>; fromCard: boolean } | null;
  /** Document values still waiting for a yes while one box is being changed. */
  card: Record<string, Answer> | null;
  answers: Record<string, Answer>;
  skipped: string[];
  capabilities: Capabilities;
}

export interface TurnResult {
  snapshot: SessionSnapshot;
  /** What was heard, when the input was a recording. */
  transcript: string | null;
  speech: SpeechItem[];
  /** Open the microphone once the speech has finished playing. */
  listen: boolean;
  notice: Notice | null;
}

const AADHAAR_DIGITS = 12;
const NUMBER_LENGTH: Partial<Record<FieldDefinition["type"], number>> = { mobile: 10, aadhaar: AADHAAR_DIGITS, pin: 6 };

/** The languages the first screen asks in. The applicant may answer in any of the six. */
const GREETING_LANGUAGES: Lang[] = ["hi", "en", "gu"];

const SKIP_WORDS = [
  "skip", "skip it", "skip this",
  "छोड़ो", "छोड़ें", "छोड़िए", "छोड दो", "इसे छोड़ दो",
  "અવગણો", "છોડો", "છોડી દો",
  "सोडा", "वगळा", "सोडून द्या",
  "বাদ দাও", "বাদ দিন", "স্কিপ",
  "ಬಿಡಿ", "ಬಿಟ್ಟುಬಿಡಿ", "ಸ್ಕಿಪ್",
];

/** A short reply that is just a request to skip. A long answer that happens to contain the word is not one. */
const isSkipRequest = (text: string) => text.split(/\s+/).length <= 4 && bestMatch(text, [true], () => SKIP_WORDS) !== null;

export class ConversationService {
  constructor(
    private readonly sessions: SessionStore,
    private readonly forms: FormRegistry,
    private readonly speech: SpeechService,
    private readonly interpreter: AnswerInterpreter,
  ) {}

  get capabilities(): Capabilities {
    return { stt: this.speech.sttAvailable, tts: this.speech.ttsAvailable, llm: this.interpreter.smart, cards: !!this.interpreter.readCard };
  }

  // ---------------------------------------------------------------- sessions

  create(): SessionSnapshot {
    return this.snapshot(this.sessions.create());
  }

  get(id: string): SessionSnapshot {
    return this.snapshot(this.sessions.require(id));
  }

  delete(id: string) {
    this.sessions.delete(id);
  }

  // ---------------------------------------------------------------- step 1: language

  /** The applicant named their language (or said something else in it). Detect the language and ask to confirm it. */
  async detectLanguage(id: string, input: TurnInput): Promise<TurnResult> {
    const session = this.expect(id, "language_detect", "language_confirm");
    const heard = await this.hear(input, "unknown");
    if (!heard.text) return this.result(session, { notice: "no_speech", transcript: heard.transcript });

    // Saying the language itself ("Hindi") is accepted instead of a name.
    const named = parseLanguageName(heard.text);
    if (named) return this.acceptLanguage(session, named, heard.transcript);

    const detected = detectLanguage(heard.text, heard.languageCode);
    if (!detected) return this.result(session, { notice: "language_unknown", transcript: heard.transcript });

    session.stage = "language_confirm";
    session.candidateLang = detected;
    session.heardName = heard.text;
    return this.result(session, {
      transcript: heard.transcript,
      speech: [await this.speech.system("confirmLanguage", detected)],
      listen: true,
    });
  }

  /** Yes or no to "is your language X?", by button (decision) or by voice. */
  async confirmLanguage(id: string, input: TurnInput & { decision?: "yes" | "no" }): Promise<TurnResult> {
    const session = this.expect(id, "language_confirm");
    const candidate = session.candidateLang!;

    let decision: YesNo | undefined = input.decision;
    let transcript: string | null = null;
    if (!decision) {
      const heard = await this.hear(input, candidate);
      transcript = heard.transcript;
      if (!heard.text) return this.result(session, { notice: "no_speech", transcript });
      const named = parseLanguageName(heard.text);
      if (named) return this.acceptLanguage(session, named, transcript);
      decision = await this.yesNo(heard.text, candidate);
    }

    if (decision === "yes") return this.acceptLanguage(session, candidate, transcript);
    if (decision === "no") return this.rejectLanguage(session, transcript);
    // An unclear reply changes nothing: the buttons are on screen.
    return this.result(session, { notice: "unclear_yes_no", transcript });
  }

  /** The applicant tapped a language. */
  async setLanguage(id: string, lang: Lang): Promise<TurnResult> {
    const session = this.sessions.require(id);
    if (!["language_detect", "language_confirm", "form_language", "form_select"].includes(session.stage)) {
      throw AppError.conflict("wrong_stage", "The language cannot be changed in the middle of a form. Start again to change it.");
    }
    return this.acceptLanguage(session, lang, null);
  }

  private async rejectLanguage(session: Session, transcript: string | null): Promise<TurnResult> {
    session.languageRejections += 1;
    session.candidateLang = null;
    session.stage = "language_detect";
    if (session.languageRejections >= MAX_LANGUAGE_REJECTIONS) return this.result(session, { transcript });
    // Ask again, in every language, since we do not know theirs yet.
    const speech = await Promise.all(LANGUAGES.map((lang) => this.speech.system("sayLanguage", lang)));
    return this.result(session, { transcript, speech, listen: true });
  }

  private async acceptLanguage(session: Session, lang: Lang, transcript: string | null): Promise<TurnResult> {
    session.lang = lang;
    session.candidateLang = null;
    session.stage = "form_language";
    session.formLang = null;
    session.formId = null;
    return this.result(session, { transcript, speech: [await this.speech.system("chooseOutput", lang)], listen: true });
  }

  // ---------------------------------------------------------------- step 2: form language and form

  /** Which language the form is written in, by tap (lang) or by voice. */
  async chooseFormLanguage(id: string, input: TurnInput & { lang?: Lang }): Promise<TurnResult> {
    const session = this.expect(id, "form_language", "form_select");
    const userLang = session.lang!;

    let picked: Lang | null = input.lang ?? null;
    let transcript: string | null = null;
    if (!picked) {
      const heard = await this.hear(input, userLang);
      transcript = heard.transcript;
      if (!heard.text) return this.result(session, { notice: "no_speech", transcript });
      picked = parseLanguageName(heard.text);
      if (!picked) return this.notUnderstood(session, transcript);
    }

    session.formLang = picked;
    session.formId = null;
    session.stage = "form_select";
    return this.result(session, { transcript, speech: [await this.speech.system("chooseForm", userLang)], listen: true });
  }

  /** Forms that exist in both the applicant's language and the form language. */
  availableForms(userLang: Lang, formLang: Lang) {
    return this.forms
      .list()
      .filter((form) => form.languages.includes(userLang) && form.languages.includes(formLang));
  }

  /** The form to fill, by tap (formId) or by voice. */
  async selectForm(id: string, input: TurnInput & { formId?: string }): Promise<TurnResult> {
    const session = this.expect(id, "form_select");
    const { userLang, formLang } = this.languages(session);

    let formId = input.formId ?? null;
    let transcript: string | null = null;
    if (!formId) {
      const heard = await this.hear(input, userLang);
      transcript = heard.transcript;
      if (!heard.text) return this.result(session, { notice: "no_speech", transcript });
      const options = this.availableForms(userLang, formLang).map((form) => ({ id: form.formId, keywords: form.keywords }));
      formId = parseFormChoice(heard.text, options);
      if (!formId) return this.notUnderstood(session, transcript);
    }

    const user = this.forms.find(formId, userLang);
    const form = this.forms.find(formId, formLang);
    if (!user || !form) {
      throw AppError.conflict("form_unavailable", "That form is not available in the chosen languages.");
    }

    session.formId = formId;
    session.units = buildUnits(user);
    session.unitIndex = 0;
    session.answers = {};
    session.skipped = [];
    session.pending = null;
    session.draft = null;
    session.edit = null;
    session.failures = 0;
    session.unclearConfirmations = 0;
    session.history = {};
    session.stage = "asking";

    // The first time a form is used its audio folder is created: the first question now, the rest in the background.
    const first = await this.speech.question(user, session.units[0].fieldIds[0]);
    this.speech.warmInBackground(user);
    if (user !== form) this.speech.warmInBackground(form);
    return this.result(session, { transcript, speech: [first], listen: true });
  }

  // ---------------------------------------------------------------- step 3: the questions

  /** An answer to the current question, spoken or typed. */
  async answer(id: string, input: TurnInput): Promise<TurnResult> {
    const session = this.expect(id, "asking", "confirming");
    const { user, form } = this.variants(session);
    // Typing while a document waits for its yes leaves it waiting.
    if (session.pending?.fromCard) return this.showCard(session, null);
    const unit = unitOf(session);
    session.pending = null;
    session.stage = "asking";

    const heard = await this.hear(input, user.language);
    if (!heard.text) return this.result(session, { notice: "no_speech", transcript: heard.transcript, speech: [await this.speech.system("notUnderstood", user.language)], listen: true });

    if (isSkipRequest(heard.text)) return this.skipCurrent(session, heard.transcript);

    const draft = session.draft?.unitIndex === session.unitIndex ? session.draft : null;
    const first = fieldOf(user, unit.fieldIds[0]);

    // A reply that is only a number is read in code. Aadhaar may also arrive a few digits at a time.
    const said = unit.fieldIds.length === 1 && NUMBER_LENGTH[first.type] ? digitsSaid(heard.text) : null;
    if (said && first.type === "aadhaar") return this.answerAadhaar(session, said, heard);
    if (said && said.length === NUMBER_LENGTH[first.type]) {
      const checked = this.checkUnit(unit, user, form, [digitsReading(first.id, said)]);
      return checked ? this.readBack(session, checked, heard) : this.failTurn(session, user.language, heard.transcript);
    }

    const turn = await this.interpret(session, heard.text, draft?.rejected);
    this.log(session, unit.id, "applicant", heard.text);

    if (turn.intent === "skip") return this.skipCurrent(session, heard.transcript);

    // A question about the form is answered, then the question is put again. It is not a failed try.
    const reply = turn.intent === "question_back" ? shortReply(turn.clarification) : null;
    if (reply) {
      const again = await this.speech.question(user, unit.fieldIds[0]);
      return this.result(session, { transcript: heard.transcript, notice: "answered", speech: [await this.speech.dynamic(reply, user.language), again], listen: true });
    }

    // Intents such as question_back are not handled yet; they count as not understood.
    const usable = turn.intent === "answer" || turn.intent === "correction";
    const digits = usable && first.type === "aadhaar" ? turn.readings[0]?.digits?.replace(/\D/g, "") : null;
    if (digits) return this.answerAadhaar(session, digits, heard);
    let checked = usable ? this.checkReply(session, unit, turn.readings) : null;
    // Speech-to-text does not decide how a name already on the form is spelled.
    if (checked && heard.transcript !== null && !isSpelledOut(heard.text)) checked = this.keepNameSpellings(session, unit, checked);
    // Say why, when the model has a reason or a reply to the applicant's own question.
    const explanation = !checked && !usable ? shortReply(turn.clarification) : null;
    if (explanation) return this.explain(session, explanation, heard.transcript);
    if (!checked) return this.failTurn(session, user.language, heard.transcript);
    return this.readBack(session, { ...checked, ...this.checkExtras(session, turn.readings) }, heard);
  }

  /** Twelve digits are checked and read back. Fewer are kept until the rest are said. */
  private async answerAadhaar(session: Session, said: string, heard: { text: string; transcript: string | null }): Promise<TurnResult> {
    const { user, form } = this.variants(session);
    const unit = unitOf(session);
    const draft = session.draft?.unitIndex === session.unitIndex ? session.draft : null;
    // All twelve at once replaces anything said before.
    const digits = said.length >= AADHAAR_DIGITS ? said : (draft?.digits ?? "") + said;
    session.draft = { unitIndex: session.unitIndex, rejected: draft?.rejected };

    if (digits.length < AADHAAR_DIGITS) {
      session.draft.digits = digits;
      session.failures = 0;
      const text = numberPrompt("moreDigits", user.language, digits);
      return this.result(session, { transcript: heard.transcript, notice: "more_digits", speech: [await this.speech.dynamic(text, user.language)], listen: true });
    }
    if (digits.length > AADHAAR_DIGITS) return this.explain(session, numberPrompt("tooManyDigits", user.language), heard.transcript);

    const checked = this.checkUnit(unit, user, form, [digitsReading(unit.fieldIds[0], digits)]);
    if (!checked) return this.explain(session, numberPrompt("invalidAadhaar", user.language, digits), heard.transcript);
    return this.readBack(session, checked, heard);
  }

  /** The current question's fields, then any its answer may also fill. */
  private fieldsToRead(session: Session): string[] {
    const { user } = this.variants(session);
    const own = unitOf(session).fieldIds;
    // Plain rules cannot tell which words belong to which box, so they read only the question asked.
    if (!this.interpreter.smart) return own;
    return [...own, ...own.flatMap((fieldId) => fieldOf(user, fieldId).alsoFills ?? [])];
  }

  /** The extra fields found in a reply. One that is missing or invalid is left for its own question. */
  private checkExtras(session: Session, readings: FieldReading[]): Record<string, Answer> {
    const { user, form } = this.variants(session);
    const own = unitOf(session).fieldIds;
    const extras: Record<string, Answer> = {};
    for (const fieldId of this.fieldsToRead(session).filter((id) => !own.includes(id))) {
      const checked = checkReading(fieldOf(user, fieldId), fieldOf(form, fieldId), readings.find((reading) => reading.fieldId === fieldId));
      if (checked.ok) extras[fieldId] = { user: checked.user, form: checked.form };
    }
    return extras;
  }

  private interpret(session: Session, transcript: string, previous?: Record<string, string>) {
    const { user, form } = this.variants(session);
    const fields = this.fieldsToRead(session).map((fieldId) => fieldOf(user, fieldId));
    // Earlier answers give the model context. Identity and phone numbers are never part of it.
    const known = Object.fromEntries(
      user.fields
        .filter((field) => session.answers[field.id] && !fields.includes(field) && !field.sensitive && field.type !== "mobile")
        .map((field) => [field.label, session.answers[field.id].user]),
    );
    return this.interpreter.interpret({ transcript, userLang: user.language, formLang: form.language, question: fields[0].question, fields, previous, known, facts: formFacts(user, fields) });
  }

  /** Nothing is stored yet: the values are said back and wait for a yes. */
  private async readBack(session: Session, checked: Record<string, Answer>, heard: { text: string; transcript: string | null }): Promise<TurnResult> {
    const { user } = this.variants(session);
    const unit = unitOf(session);
    session.failures = 0;
    session.unclearConfirmations = 0;
    session.draft = null;
    session.pending = { unitIndex: session.unitIndex, heard: heard.text, answers: checked };
    session.stage = "confirming";
    // With more than one box, each value is named, so the applicant can check the split.
    const fieldIds = this.fieldsToRead(session).filter((fieldId) => checked[fieldId]);
    const spoken = fieldIds
      .map((fieldId) => {
        const field = fieldOf(user, fieldId);
        const value = speakValue(field, checked[fieldId].user, user.language);
        return unit.fieldIds.length > 1 || fieldIds.length > 1 ? `${field.label}: ${value}` : value;
      });
    return this.result(session, {
      transcript: heard.transcript,
      speech: [await this.speech.dynamic(readback(spoken, user.language), user.language)],
      listen: true,
    });
  }

  /** Yes or no to the read-back, by button (decision) or by voice. */
  async confirm(id: string, input: TurnInput & { decision?: "yes" | "no" }): Promise<TurnResult> {
    const session = this.expect(id, "confirming");
    const { user } = this.variants(session);

    let decision: YesNo | undefined = input.decision;
    let transcript: string | null = null;
    if (!decision) {
      const heard = await this.hear(input, user.language);
      transcript = heard.transcript;
      if (!heard.text) return this.result(session, { notice: "no_speech", transcript, listen: true });
      const plain = parseYesNo(heard.text);
      decision = plain ?? (await this.interpreter.classifyYesNo(heard.text, user.language));
      // "No, the building is Shanti Heights" carries the correction: use it rather than asking again.
      if (!plain && decision !== "yes" && this.interpreter.smart && !session.pending!.fromCard) {
        const { corrected, reply } = await this.correction(session, heard.text);
        if (corrected) return this.readBack(session, corrected, { text: heard.text, transcript });
        if (reply) {
          // They asked something about the read-back: answer it and wait for yes or no again.
          const speech = [await this.speech.dynamic(reply, user.language), await this.speech.system("confirmAnswer", user.language)];
          return this.result(session, { transcript, notice: "answered", speech, listen: true });
        }
      }
    }

    if (decision === "yes") return this.commit(session, transcript);

    if (session.pending!.fromCard && decision === "no") {
      // A longer "no, the date is wrong" is about one box: only a plain no throws the document away.
      if (!input.decision && !parseYesNo(transcript ?? input.text ?? "")) {
        return this.result(session, { transcript, notice: "unclear_yes_no", speech: [await this.speech.system("cardFix", user.language)], listen: true });
      }
      return this.dropCard(session, transcript);
    }

    if (decision === "no") {
      const rejected = valuesOf(session.pending!.answers);
      session.pending = null;
      session.stage = "asking";
      const unit = unitOf(session);
      // With a language model, only the wrong part needs saying. Plain rules need the whole answer.
      if (this.interpreter.smart) {
        session.draft = { unitIndex: session.unitIndex, rejected };
        return this.result(session, { transcript, notice: "correct_it", speech: [await this.speech.system("correctIt", user.language)], listen: true });
      }
      return this.result(session, {
        transcript,
        speech: [await this.speech.system("tryAgain", user.language), await this.speech.question(user, unit.fieldIds[0])],
        listen: true,
      });
    }

    session.unclearConfirmations += 1;
    return this.result(session, {
      transcript,
      notice: "unclear_yes_no",
      speech: [await this.speech.system("confirmAnswer", user.language)],
      listen: session.unclearConfirmations < MAX_UNCLEAR_CONFIRMATIONS,
    });
  }

  /** The read-back value with the applicant's change applied, or the answer to a question they asked instead. */
  private async correction(session: Session, text: string): Promise<{ corrected: Record<string, Answer> | null; reply: string | null }> {
    const { user, form } = this.variants(session);
    const unit = unitOf(session);
    const pending = session.pending!.answers;
    const turn = await this.interpret(session, text, valuesOf(pending));
    if (turn.intent === "question_back") return { corrected: null, reply: shortReply(turn.clarification) };
    if (turn.intent !== "answer" && turn.intent !== "correction") return { corrected: null, reply: null };
    const own = this.checkUnit(unit, user, form, turn.readings) ?? this.checkReply(session, unit, turn.readings);
    const kept = Object.fromEntries(Object.entries(pending).filter(([fieldId]) => !own || !unit.fieldIds.includes(fieldId)));
    const merged = { ...kept, ...own, ...this.checkExtras(session, turn.readings) };
    // The same values again would only repeat what was just turned down.
    const changed = Object.keys(merged).some((fieldId) => merged[fieldId].user !== pending[fieldId]?.user);
    return { corrected: changed ? merged : null, reply: null };
  }

  /** Reads a photo of an Aadhaar or PAN card. What it holds is shown for a yes or no before it is stored. */
  async readCard(id: string, images: { buffer: Buffer; mimeType: string }[]): Promise<TurnResult> {
    const session = this.expect(id, "asking", "confirming", "review");
    if (!this.interpreter.readCard) throw AppError.unavailable("cards_unavailable", "Reading cards is not set up on this server.");
    const { user, form } = this.variants(session);
    const fields = user.fields.filter((field) => field.fromCard);
    const { documents } = user;
    const read = await this.interpreter.readCard({ images, userLang: user.language, formLang: form.language, documents, fields });
    const card = read.card !== "other" && documents.includes(read.card) ? read.card : "other";

    const found: Record<string, Answer> = {};
    for (const field of card === "other" ? [] : fields) {
      // An Aadhaar number is taken from the Aadhaar card only.
      if (field.type === "aadhaar" && card !== "aadhaar") continue;
      const checked = checkReading(field, fieldOf(form, field.id), read.readings.find((reading) => reading.fieldId === field.id));
      if (checked.ok) found[field.id] = { user: checked.user, form: checked.form };
    }
    if (!Object.keys(found).length) {
      return this.result(session, { notice: "card_unreadable", speech: [await this.speech.system("cardUnreadable", user.language)] });
    }

    session.draft = null;
    session.failures = 0;
    session.unclearConfirmations = 0;
    // A second card adds to the first: its values win, and whatever it does not show is kept.
    const earlier = session.edit?.card.answers ?? (session.pending?.fromCard ? session.pending.answers : undefined);
    session.edit = null;
    session.pending = { unitIndex: session.unitIndex, heard: "", answers: { ...earlier, ...found }, fromCard: true, earlier };
    session.stage = "confirming";
    // A fixed sentence: the card's details are on screen and are not sent to the speech service.
    return this.result(session, { speech: [await this.speech.system("cardCheck", user.language)], listen: true });
  }

  /** Stores everything read from the card, then asks the first question it did not answer. */
  private async commitCard(session: Session, transcript: string | null): Promise<TurnResult> {
    const { user } = this.variants(session);
    for (const [fieldId, answer] of Object.entries(session.pending!.answers)) {
      session.answers[fieldId] = answer;
      session.skipped = session.skipped.filter((skipped) => skipped !== fieldId);
    }
    // A card with no middle name should not bring the name question back.
    for (const unit of session.units) {
      if (!unit.fieldIds.some((fieldId) => session.answers[fieldId])) continue;
      const empty = unit.fieldIds.filter((fieldId) => !session.answers[fieldId] && !session.skipped.includes(fieldId));
      if (empty.every((fieldId) => !fieldOf(user, fieldId).required)) session.skipped.push(...empty);
    }
    session.pending = null;
    session.failures = 0;
    session.unitIndex = -1;
    return this.advance(session, transcript, user);
  }

  /** The applicant said the card was read wrongly: nothing from that upload is kept. */
  private async dropCard(session: Session, transcript: string | null): Promise<TurnResult> {
    const { user } = this.variants(session);
    const { earlier } = session.pending!;
    if (earlier) {
      // The card before this one is still waiting for its own yes or no.
      session.pending = { unitIndex: session.unitIndex, heard: "", answers: earlier, fromCard: true };
      session.unclearConfirmations = 0;
      return this.result(session, { transcript, speech: [await this.speech.system("cardCheck", user.language)], listen: true });
    }
    session.pending = null;
    const unit = session.units[session.unitIndex];
    // The question in hand may have been answered by changing its box while the document waited.
    if (unit.fieldIds.every((fieldId) => session.answers[fieldId] || session.skipped.includes(fieldId))) return this.advance(session, transcript, user);
    session.stage = "asking";
    return this.result(session, { transcript, speech: [await this.speech.question(user, unit.fieldIds[0])], listen: true });
  }

  /** Puts the waiting document values back up for their yes or no. */
  private async showCard(session: Session, transcript: string | null): Promise<TurnResult> {
    const { user } = this.variants(session);
    if (session.edit) session.pending = session.edit.card;
    session.edit = null;
    session.draft = null;
    session.failures = 0;
    session.unclearConfirmations = 0;
    session.stage = "confirming";
    return this.result(session, { transcript, speech: [await this.speech.system("cardCheck", user.language)], listen: true });
  }

  /** Stores the boxes that were changed, and takes them out of what the document still has to confirm. */
  private async commitEdit(session: Session, transcript: string | null): Promise<TurnResult> {
    const { user } = this.variants(session);
    const { card } = session.edit!;
    const unit = unitOf(session);
    const { answers } = session.pending!;
    this.store(session, unit, answers);
    for (const fieldId of [...unit.fieldIds, ...Object.keys(answers)]) {
      delete card.answers[fieldId];
      delete card.earlier?.[fieldId];
    }
    if (Object.keys(card.answers).length) return this.showCard(session, transcript);
    session.edit = null;
    session.pending = null;
    session.draft = null;
    session.unitIndex = -1;
    return this.advance(session, transcript, user);
  }

  /** Leave the current question unanswered and move on. */
  async skip(id: string): Promise<TurnResult> {
    const session = this.expect(id, "asking", "confirming");
    if (session.pending?.fromCard) return this.showCard(session, null);
    return this.skipCurrent(session, null);
  }

  /** Go to a question: the one for a tapped box, or the one before the current one. */
  async goto(id: string, target: { fieldId?: string; previous?: boolean }): Promise<TurnResult> {
    const session = this.expect(id, "asking", "confirming", "review");
    const { user } = this.variants(session);

    let index: number;
    if (target.fieldId) {
      index = session.units.findIndex((unit) => unit.fieldIds.includes(target.fieldId!));
      if (index < 0) throw AppError.notFound("field_not_found", `No field "${target.fieldId}" in this form.`);
    } else {
      index = Math.max(0, (session.stage === "review" ? session.units.length : session.unitIndex) - 1);
    }

    // Changing a box while a document waits for its yes keeps everything else read from it.
    const card = session.edit?.card ?? (session.pending?.fromCard ? session.pending : null);
    const fieldId = target.fieldId ?? session.units[index].fieldIds[0];
    if (card) session.edit = { fieldId, card };
    else session.unitIndex = index;
    session.pending = null;
    const unit = unitOf(session);
    const current = valuesInHand(session, unit);
    session.draft = Object.keys(current).length ? { unitIndex: session.unitIndex, rejected: valuesOf(current) } : null;
    session.failures = 0;
    session.stage = "asking";
    return this.result(session, { speech: [await this.speech.question(user, unit.fieldIds[0])], listen: true });
  }

  /**
   * Go back to an earlier step to change a choice. Everything chosen after that step is cleared,
   * including answers, because they belong to the old choice.
   */
  async rewind(id: string, step: RewindStep): Promise<TurnResult> {
    const session = this.sessions.require(id);
    const clearForm = () => {
      session.formId = null;
      session.units = [];
      session.unitIndex = 0;
      session.answers = {};
      session.skipped = [];
      session.pending = null;
      session.draft = null;
      session.edit = null;
      session.failures = 0;
      session.unclearConfirmations = 0;
      session.history = {};
    };

    if (step === "language") {
      clearForm();
      Object.assign(session, { lang: null, candidateLang: null, heardName: "", languageRejections: 0, formLang: null, stage: "language_detect" satisfies Stage });
      const speech = await Promise.all(GREETING_LANGUAGES.map((lang) => this.speech.system("sayLanguage", lang)));
      return this.result(session, { speech, listen: true });
    }
    if (!session.lang) throw AppError.conflict("wrong_stage", "Choose your language first.");
    if (step === "form_language") {
      clearForm();
      session.formLang = null;
      session.stage = "form_language";
      return this.result(session, { speech: [await this.speech.system("chooseOutput", session.lang)], listen: true });
    }
    if (!session.formLang) throw AppError.conflict("wrong_stage", "Choose the form language first.");
    clearForm();
    session.stage = "form_select";
    return this.result(session, { speech: [await this.speech.system("chooseForm", session.lang)], listen: true });
  }

  // ---------------------------------------------------------------- internals

  private async commit(session: Session, transcript: string | null): Promise<TurnResult> {
    const { user } = this.variants(session);
    const pending = session.pending!;
    if (pending.fromCard) return this.commitCard(session, transcript);
    if (session.edit) return this.commitEdit(session, transcript);
    this.store(session, session.units[pending.unitIndex], pending.answers);
    session.pending = null;
    session.draft = null;
    session.failures = 0;
    return this.advance(session, transcript, user);
  }

  /** Saves a confirmed group of answers, and any other boxes the same reply filled. */
  private store(session: Session, unit: AskUnit, answers: Record<string, Answer>) {
    for (const fieldId of unit.fieldIds) {
      const answer = answers[fieldId];
      session.skipped = session.skipped.filter((skipped) => skipped !== fieldId);
      if (answer) session.answers[fieldId] = answer;
      else {
        // An optional part that was not said, such as a middle name, stays empty and is not asked again.
        delete session.answers[fieldId];
        session.skipped.push(fieldId);
      }
    }
    for (const [fieldId, answer] of Object.entries(answers)) {
      if (unit.fieldIds.includes(fieldId)) continue;
      session.answers[fieldId] = answer;
      session.skipped = session.skipped.filter((skipped) => skipped !== fieldId);
    }
  }

  private async skipCurrent(session: Session, transcript: string | null): Promise<TurnResult> {
    // Skipping a box being changed leaves it as the document had it.
    if (session.edit) return this.showCard(session, transcript);
    const { user } = this.variants(session);
    const unit = session.units[session.unitIndex];
    for (const fieldId of unit.fieldIds) {
      if (!session.answers[fieldId] && !session.skipped.includes(fieldId)) session.skipped.push(fieldId);
    }
    session.pending = null;
    session.draft = null;
    session.failures = 0;
    return this.advance(session, transcript, user);
  }

  /** The next question nobody has answered or skipped, or review when none is left. */
  private async advance(session: Session, transcript: string | null, user: FormVariant): Promise<TurnResult> {
    const total = session.units.length;
    const open = (unit: AskUnit) => unit.fieldIds.some((fieldId) => !session.answers[fieldId] && !session.skipped.includes(fieldId));
    const order = Array.from({ length: total }, (_, i) => (session.unitIndex + 1 + i) % total);
    const next = order.find((index) => open(session.units[index]));

    if (next === undefined) {
      session.stage = "review";
      return this.result(session, { transcript, speech: [await this.speech.system("review", user.language)], listen: false });
    }
    session.unitIndex = next;
    session.stage = "asking";
    return this.result(session, { transcript, speech: [await this.speech.question(user, session.units[next].fieldIds[0])], listen: true });
  }

  private checkUnit(unit: AskUnit, user: FormVariant, form: FormVariant, readings: FieldReading[]): Record<string, Answer> | null {
    const answers: Record<string, Answer> = {};
    for (const fieldId of unit.fieldIds) {
      const userField = fieldOf(user, fieldId);
      const checked = checkReading(userField, fieldOf(form, fieldId), readings.find((reading) => reading.fieldId === fieldId));
      if (checked.ok) answers[fieldId] = { user: checked.user, form: checked.form };
      else if (userField.required) return null;
    }
    return Object.keys(answers).length ? answers : null;
  }

  /**
   * A reply to a question. One that changes only some boxes of a group that already has
   * values, such as the middle name alone, keeps the other boxes as they were.
   */
  private checkReply(session: Session, unit: AskUnit, readings: FieldReading[]): Record<string, Answer> | null {
    const { user, form } = this.variants(session);
    const whole = this.checkUnit(unit, user, form, readings);
    const current = valuesInHand(session, unit);
    if (whole || unit.fieldIds.length === 1 || !Object.keys(current).length) return whole;
    const changed: Record<string, Answer> = {};
    for (const fieldId of unit.fieldIds) {
      const checked = checkReading(fieldOf(user, fieldId), fieldOf(form, fieldId), readings.find((reading) => reading.fieldId === fieldId));
      if (checked.ok) changed[fieldId] = { user: checked.user, form: checked.form };
    }
    const merged = { ...current, ...changed };
    const complete = unit.fieldIds.every((fieldId) => merged[fieldId] || !fieldOf(user, fieldId).required);
    return Object.keys(changed).length && complete ? merged : null;
  }

  private keepNameSpellings(session: Session, unit: AskUnit, answers: Record<string, Answer>): Record<string, Answer> {
    const { user } = this.variants(session);
    const isName = (fieldId: string) => fieldOf(user, fieldId).type === "person_name";
    const known = Object.entries(valuesInHand(session, unit)).flatMap(([fieldId, answer]) => (isName(fieldId) ? [answer] : []));
    return Object.fromEntries(Object.entries(answers).map(([fieldId, answer]) => [fieldId, isName(fieldId) ? keepSpelling(answer, known) : answer]));
  }

  private async failTurn(session: Session, lang: Lang, transcript: string | null): Promise<TurnResult> {
    session.failures += 1;
    const tooMany = session.failures >= FAILURES_BEFORE_HINT;
    return this.result(session, {
      transcript,
      notice: "not_understood",
      speech: [await this.speech.system(tooMany ? "skipHint" : "notUnderstood", lang)],
      listen: !tooMany,
    });
  }

  /** A reply that cannot be used, with the reason. Counts toward the typing hint like any other miss. */
  private async explain(session: Session, reason: string, transcript: string | null): Promise<TurnResult> {
    const lang = session.lang!;
    session.failures += 1;
    const tooMany = session.failures >= FAILURES_BEFORE_HINT;
    const text = tooMany ? `${reason} ${promptText("skipHint", lang)}` : reason;
    return this.result(session, { transcript, notice: "not_understood", speech: [await this.speech.dynamic(text, lang)], listen: !tooMany });
  }

  private async notUnderstood(session: Session, transcript: string | null): Promise<TurnResult> {
    const lang = session.lang ?? "en";
    return this.result(session, { transcript, notice: "not_understood", speech: [await this.speech.system("notUnderstood", lang)], listen: true });
  }

  /** Reads typed text as it is, or transcribes a recording. */
  private async hear(input: TurnInput, language: Lang | "unknown") {
    if (input.text !== undefined) {
      const text = input.text.replace(/\s+/g, " ").trim().slice(0, 500);
      return { text, transcript: null, languageCode: null as string | null };
    }
    if (!input.audio) throw AppError.badRequest("no_input", "Send a recording (audio) or typed text (text).");
    const { buffer, mimeType, filename } = input.audio;
    const result = await this.speech.transcribe({ audio: buffer, mimeType, filename, language });
    const transcript = result.transcript.replace(/\s+/g, " ").trim();
    return { text: transcript, transcript, languageCode: result.languageCode };
  }

  private async yesNo(text: string, lang: Lang): Promise<YesNo> {
    return parseYesNo(text) ?? (await this.interpreter.classifyYesNo(text, lang));
  }

  private expect(id: string, ...stages: Stage[]): Session {
    const session = this.sessions.require(id);
    if (!stages.includes(session.stage)) {
      throw AppError.conflict("wrong_stage", `This step is not available now (the session is at "${session.stage}").`);
    }
    return session;
  }

  private languages(session: Session): { userLang: Lang; formLang: Lang } {
    if (!session.lang || !session.formLang) throw AppError.conflict("wrong_stage", "Choose the languages first.");
    return { userLang: session.lang, formLang: session.formLang };
  }

  private variants(session: Session): { user: FormVariant; form: FormVariant } {
    const { userLang, formLang } = this.languages(session);
    const user = session.formId ? this.forms.find(session.formId, userLang) : null;
    const form = session.formId ? this.forms.find(session.formId, formLang) : null;
    if (!user || !form) throw AppError.conflict("wrong_stage", "Choose a form first.");
    return { user, form };
  }

  private log(session: Session, unitId: string, role: "applicant" | "assistant", text: string) {
    (session.history[unitId] ??= []).push({ role, text });
  }

  private async result(
    session: Session,
    parts: { transcript?: string | null; speech?: SpeechItem[]; listen?: boolean; notice?: Notice | null },
  ): Promise<TurnResult> {
    this.sessions.touch(session);
    return {
      snapshot: this.snapshot(session),
      transcript: parts.transcript ?? null,
      speech: parts.speech ?? [],
      listen: parts.listen ?? false,
      notice: parts.notice ?? null,
    };
  }

  snapshot(session: Session): SessionSnapshot {
    const user = session.lang && session.formId ? this.forms.find(session.formId, session.lang) : null;
    const unit = user && ["asking", "confirming"].includes(session.stage) ? unitOf(session) : null;
    const first = unit && user ? fieldOf(user, unit.fieldIds[0]) : null;
    const answered = new Set(Object.keys(session.answers));
    return {
      id: session.id,
      stage: session.stage,
      lang: session.lang,
      candidateLang: session.candidateLang,
      heard: session.heardName,
      manualLanguage: session.languageRejections >= MAX_LANGUAGE_REJECTIONS,
      formLang: session.formLang,
      formId: session.formId,
      progress: {
        answered: session.units.filter(
          (u) => u.fieldIds.some((fieldId) => answered.has(fieldId)) && u.fieldIds.every((fieldId) => answered.has(fieldId) || session.skipped.includes(fieldId)),
        ).length,
        total: session.units.length,
        index: session.unitIndex,
      },
      current: unit && first ? { unitId: unit.id, fieldIds: unit.fieldIds, question: first.question, help: first.help ?? null } : null,
      pending: session.pending ? { heard: session.pending.heard, answers: session.pending.answers, fromCard: !!session.pending.fromCard } : null,
      card: session.edit?.card.answers ?? null,
      answers: session.answers,
      skipped: session.skipped,
      capabilities: this.capabilities,
    };
  }
}

/** The question in hand. Changing a box asks its whole group again, such as all three name boxes. */
function unitOf(session: Session): AskUnit {
  const { edit } = session;
  return edit ? session.units.find((unit) => unit.fieldIds.includes(edit.fieldId))! : session.units[session.unitIndex];
}

/** What a group's boxes show now: saved answers, or a document's values still waiting for a yes. */
function valuesInHand(session: Session, unit: AskUnit): Record<string, Answer> {
  const card = session.edit?.card.answers;
  return Object.fromEntries(
    unit.fieldIds.flatMap((fieldId) => {
      const answer = card?.[fieldId] ?? session.answers[fieldId];
      return answer ? [[fieldId, answer]] : [];
    }),
  );
}

const digitsReading = (fieldId: string, digits: string): FieldReading => ({ fieldId, value: null, formValue: null, optionId: null, number: null, digits });

/** The applicant-language wording of each answer, by field id. */
const valuesOf = (answers: Record<string, Answer>) => Object.fromEntries(Object.entries(answers).map(([fieldId, answer]) => [fieldId, answer.user]));

const shortReply = (text: string | null) => text?.trim().slice(0, 400) || null;

/** What the model may tell an applicant who asks about the form or the current box. */
function formFacts(variant: FormVariant, fields: FieldDefinition[]): string {
  return [
    `Form: ${variant.title} (${variant.about})`,
    `Issued by: ${variant.authority}, ${variant.department}`,
    `Form number (also called form ID): ${variant.formNo}`,
    "Application number: left blank on the form. The applicant does not fill it in; the office gives it when the form is submitted.",
    `This is a sample layout: ${variant.notice}`,
    ...fields.map((field) => `Current box: ${field.label}. ${field.help ?? ""}${field.mask ? " The printed copy shows only its last four digits." : ""}`),
    "Any question can be skipped. Answers are deleted after the session ends.",
  ].join("\n");
}

/** Questions in form order. Fields that share an askGroup are asked together, in one question. */
export function buildUnits(variant: FormVariant): AskUnit[] {
  const units: AskUnit[] = [];
  for (const field of variant.fields) {
    const existing = field.askGroup ? units.find((unit) => unit.id === field.askGroup) : undefined;
    if (existing) existing.fieldIds.push(field.id);
    else units.push({ id: field.askGroup ?? field.id, fieldIds: [field.id] });
  }
  return units;
}

function fieldOf(variant: FormVariant, fieldId: string): FieldDefinition {
  const field = variant.fields.find((candidate) => candidate.id === fieldId);
  if (!field) throw AppError.notFound("field_not_found", `No field "${fieldId}" in this form.`);
  return field;
}

