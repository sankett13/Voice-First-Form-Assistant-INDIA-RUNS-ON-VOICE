import type { FieldReading } from "../src/domain/answers";
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import type { TurnResult } from "../src/services/conversation-service";
import type { AnswerInterpreter, TurnInterpretation } from "../src/providers/llm/types";
import { aadhaarFrom } from "./answers.test";
import { makeApp, speak, type TestApp } from "./helpers";

let ctx: TestApp | undefined;
afterEach(async () => {
  await ctx?.cleanup();
});

async function newSession(app: TestApp) {
  const res = await request(app.app).post("/api/sessions").expect(201);
  return res.body.data.id as string;
}

/** POSTs a recording of the given words. */
const say = (app: TestApp, url: string, words: string) => request(app.app).post(url).attach("audio", speak(words), { filename: "a.webm", contentType: "audio/webm" });

const turn = (res: { body: { data: TurnResult } }) => res.body.data;

/** Gets a session to the first question: language hi, form language en, domicile form. */
async function toFirstQuestion(app: TestApp, formId = "domicile-certificate") {
  const id = await newSession(app);
  const detected = turn(await say(app, `/api/sessions/${id}/language/detect`, "रमेश कुमार शर्मा").expect(200));
  expect(detected.snapshot.stage).toBe("language_confirm");
  expect(detected.snapshot.candidateLang).toBe("hi");
  turn(await request(app.app).post(`/api/sessions/${id}/language/confirm`).send({ decision: "yes" }).expect(200));
  turn(await request(app.app).post(`/api/sessions/${id}/form-language`).send({ lang: "en" }).expect(200));
  return { id, started: turn(await request(app.app).post(`/api/sessions/${id}/form`).send({ formId }).expect(200)) };
}

describe("language step", () => {
  it("detects the language from the spoken name and asks to confirm it in that language", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    const result = turn(await say(ctx, `/api/sessions/${id}/language/detect`, "હિતેશ પટેલ").expect(200));

    expect(result.transcript).toBe("હિતેશ પટેલ");
    expect(result.snapshot).toMatchObject({ stage: "language_confirm", candidateLang: "gu", heard: "હિતેશ પટેલ" });
    expect(result.speech).toHaveLength(1);
    expect(result.speech[0]).toMatchObject({ lang: "gu", text: expect.stringContaining("ગુજરાતી") });
    expect(result.speech[0].audio?.url).toBe("/audio/_system/gu/confirmLanguage.mp3");
    expect(result.listen).toBe(true);
    // The audio file really is on disk, in the repo-style folder, ready to be served.
    await request(ctx.app).get("/audio/_system/gu/confirmLanguage.mp3").expect(200);
  });

  it("uses Sarvam's language label for Latin text", async () => {
    ctx = makeApp();
    ctx.stt.languageCode = "hi-IN";
    const id = await newSession(ctx);
    const result = turn(await say(ctx, `/api/sessions/${id}/language/detect`, "Ramesh Sharma").expect(200));
    expect(result.snapshot.candidateLang).toBe("hi");
  });

  it("accepts a spoken language name instead of a name", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    const result = turn(await say(ctx, `/api/sessions/${id}/language/detect`, "Gujarati").expect(200));
    expect(result.snapshot).toMatchObject({ stage: "form_language", lang: "gu" });
  });

  it("goes back to listening when the language is rejected, and offers only buttons after two rejections", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    await say(ctx, `/api/sessions/${id}/language/detect`, "रमेश").expect(200);
    const first = turn(await request(ctx.app).post(`/api/sessions/${id}/language/confirm`).send({ decision: "no" }).expect(200));
    expect(first.snapshot).toMatchObject({ stage: "language_detect", manualLanguage: false });
    expect(first.speech.map((item) => item.lang)).toEqual(["hi", "en", "gu", "mr", "bn", "kn"]);

    await say(ctx, `/api/sessions/${id}/language/detect`, "રમેશ").expect(200);
    const second = turn(await say(ctx, `/api/sessions/${id}/language/confirm`, "ના").expect(200));
    expect(second.snapshot).toMatchObject({ stage: "language_detect", manualLanguage: true });
    expect(second.speech).toHaveLength(0);

    const tapped = turn(await request(ctx.app).post(`/api/sessions/${id}/language`).send({ lang: "en" }).expect(200));
    expect(tapped.snapshot).toMatchObject({ stage: "form_language", lang: "en" });
  });

  it("confirms by voice and treats an unclear reply as no change", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    await say(ctx, `/api/sessions/${id}/language/detect`, "રમેશ").expect(200);
    const unclear = turn(await say(ctx, `/api/sessions/${id}/language/confirm`, "hmm maybe").expect(200));
    expect(unclear.notice).toBe("unclear_yes_no");
    expect(unclear.snapshot.stage).toBe("language_confirm");
    const yes = turn(await say(ctx, `/api/sessions/${id}/language/confirm`, "હા").expect(200));
    expect(yes.snapshot).toMatchObject({ stage: "form_language", lang: "gu" });
  });

  it("reports an empty recording instead of failing", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    const result = turn(await say(ctx, `/api/sessions/${id}/language/detect`, "   ").expect(200));
    expect(result.notice).toBe("no_speech");
    expect(result.snapshot.stage).toBe("language_detect");
  });
});

describe("form steps", () => {
  it("lists only forms that exist in both chosen languages, and the form language by voice", async () => {
    ctx = makeApp();
    const forms = await request(ctx.app).get("/api/forms?userLang=hi&formLang=gu").expect(200);
    expect(forms.body.data.map((form: { formId: string }) => form.formId).sort()).toEqual(["domicile-certificate", "income-certificate", "scholarship"]);

    const id = await newSession(ctx);
    await request(ctx.app).post(`/api/sessions/${id}/language`).send({ lang: "hi" }).expect(200);
    const picked = turn(await say(ctx, `/api/sessions/${id}/form-language`, "अंग्रेज़ी").expect(200));
    expect(picked.snapshot).toMatchObject({ stage: "form_select", formLang: "en" });
  });

  it("picks the form by voice", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    await request(ctx.app).post(`/api/sessions/${id}/language`).send({ lang: "en" }).expect(200);
    await request(ctx.app).post(`/api/sessions/${id}/form-language`).send({ lang: "hi" }).expect(200);
    const res = turn(await say(ctx, `/api/sessions/${id}/form`, "I want the scholarship one").expect(200));
    expect(res.snapshot).toMatchObject({ stage: "asking", formId: "scholarship" });
  });

  it("creates the form's audio folder the first time and asks the first question with audio", async () => {
    ctx = makeApp();
    const { id, started } = await toFirstQuestion(ctx);
    expect(started.snapshot.stage).toBe("asking");
    expect(started.snapshot.current).toMatchObject({ fieldIds: ["applicant_name"] });
    expect(started.speech[0]).toMatchObject({ lang: "hi", fieldId: "applicant_name" });
    expect(started.speech[0].audio?.url).toBe("/audio/domicile-certificate/hi/applicant_name.mp3");
    expect(started.listen).toBe(true);

    // The rest of the questions are generated in the background.
    await ctx.container.speech.idle();
    const folder = path.join(ctx.audioDir, "domicile-certificate", "hi");
    expect(fs.readdirSync(folder).filter((name) => name.endsWith(".mp3")).length).toBe(11);
    expect(fs.existsSync(path.join(ctx.audioDir, "domicile-certificate", "en", "manifest.json"))).toBe(true);

    // A second applicant on the same form costs no more speech calls for the questions.
    const before = ctx.tts.calls.length;
    await toFirstQuestion(ctx);
    await ctx.container.speech.idle();
    expect(ctx.tts.calls.slice(before).map((call) => call.text)).toEqual([]);
    expect(id).toBeTruthy();
  });

  it("refuses steps out of order", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    const res = await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: "x" }).expect(409);
    expect(res.body.error.code).toBe("wrong_stage");
  });
});

describe("filling a form by voice", () => {
  it("reads the answer back, aloud, before it is stored", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);

    const heard = turn(await say(ctx, `/api/sessions/${id}/answer`, "मेरा नाम रमेश कुमार शर्मा है").expect(200));
    expect(heard.snapshot.stage).toBe("confirming");
    expect(heard.snapshot.answers).toEqual({}); // not stored yet
    expect(heard.snapshot.pending?.answers.applicant_name.user).toBe("रमेश कुमार शर्मा");
    expect(heard.speech[0].text).toContain("रमेश कुमार शर्मा");
    expect(heard.speech[0].text).toContain("क्या यह सही है");
    expect(heard.speech[0].audio?.base64).toBeTruthy(); // spoken, and never written to disk
    expect(heard.speech[0].audio?.url).toBeUndefined();

    const confirmed = turn(await request(ctx.app).post(`/api/sessions/${id}/confirm`).send({ decision: "yes" }).expect(200));
    expect(confirmed.snapshot.answers.applicant_name).toEqual({ user: "रमेश कुमार शर्मा", form: "रमेश कुमार शर्मा" });
    expect(confirmed.snapshot.current?.fieldIds).toEqual(["dob"]);
    expect(confirmed.speech[0].fieldId).toBe("dob");
  });

  it("never writes readbacks (which contain answers) to disk", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    await say(ctx, `/api/sessions/${id}/answer`, "रमेश कुमार शर्मा").expect(200);
    await ctx.container.speech.idle();
    const files = fs.readdirSync(ctx.audioDir, { recursive: true }).map(String);
    expect(files.filter((file) => file.endsWith(".mp3"))).not.toEqual([]);
    for (const file of files.filter((name) => name.endsWith(".mp3"))) {
      expect(fs.readFileSync(path.join(ctx.audioDir, file), "utf8")).not.toContain("रमेश");
    }
  });

  it("asks again on 'no' and keeps nothing", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    await say(ctx, `/api/sessions/${id}/answer`, "रमेश कुमार").expect(200);
    const no = turn(await say(ctx, `/api/sessions/${id}/confirm`, "नहीं").expect(200));
    expect(no.snapshot).toMatchObject({ stage: "asking", pending: null, answers: {} });
    expect(no.speech.map((item) => item.fieldId)).toEqual([undefined, "applicant_name"]);
  });

  it("does not accept an invalid value and suggests typing after repeated failures", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    // Move to the mobile question by tapping its box.
    await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "mobile" }).expect(200);

    const first = turn(await say(ctx, `/api/sessions/${id}/answer`, "12345").expect(200));
    expect(first).toMatchObject({ notice: "not_understood", listen: true });
    expect(first.snapshot.stage).toBe("asking");
    await say(ctx, `/api/sessions/${id}/answer`, "12345").expect(200);
    const third = turn(await say(ctx, `/api/sessions/${id}/answer`, "12345").expect(200));
    expect(third.listen).toBe(false);
    expect(third.speech[0].text).toContain("टाइप");
  });

  it("skips a question by voice or by button, and can go back or jump to a box", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    const skipped = turn(await say(ctx, `/api/sessions/${id}/answer`, "skip").expect(200));
    expect(skipped.snapshot.skipped).toEqual(["applicant_name"]);
    expect(skipped.snapshot.current?.fieldIds).toEqual(["dob"]);

    const back = turn(await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ previous: true }).expect(200));
    expect(back.snapshot.current?.fieldIds).toEqual(["applicant_name"]);

    const jumped = turn(await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "pin" }).expect(200));
    expect(jumped.snapshot.current?.fieldIds).toEqual(["pin"]);
    const skippedByButton = turn(await request(ctx.app).post(`/api/sessions/${id}/skip`).expect(200));
    expect(skippedByButton.snapshot.skipped).toContain("pin");
  });

  it("fills the whole form, reaches review, and prints it with every answer in its box", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    const aadhaar = aadhaarFrom("48219037551");
    const spoken = [
      "मेरा नाम रमेश कुमार शर्मा है",
      "15/08/1985",
      "सुरेश कुमार शर्मा",
      "पुरुष",
      "9876543210",
      aadhaar,
      "बारह गांधी नगर सोसायटी नवरंगपुरा",
      "अहमदाबाद",
      "380009",
      "12 वर्ष",
      "शिक्षा",
    ];

    let last: TurnResult | undefined;
    for (const words of spoken) {
      const heard = turn(await say(ctx, `/api/sessions/${id}/answer`, words).expect(200));
      expect(heard.snapshot.stage, words).toBe("confirming");
      last = turn(await say(ctx, `/api/sessions/${id}/confirm`, "हाँ सही है").expect(200));
    }

    expect(last?.snapshot.stage).toBe("review");
    expect(last?.listen).toBe(false);
    expect(last?.snapshot.progress).toMatchObject({ answered: 11, total: 11 });
    expect(last?.snapshot.skipped).toEqual([]);

    const page = (await request(ctx.app).get(`/api/sessions/${id}/document?pane=form`).expect(200)).text;
    expect(page).toContain("<!doctype html>");
    expect(page).toContain("Domicile Certificate application"); // the form language is English
    expect(page).toContain("रमेश कुमार शर्मा");
    const sheet = cheerio.load(page);
    expect(sheet("#f-pin .fs-box").map((_, box) => sheet(box).text()).get().join("")).toBe("380009");
    expect(sheet("#f-aadhaar .fs-box").map((_, box) => sheet(box).text()).get().join("")).toBe(`••••••••${aadhaar.slice(-4)}`); // Aadhaar is masked
    expect(page).not.toContain(aadhaar);

    // Tapping a box in review reopens that question.
    const reopened = turn(await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "district" }).expect(200));
    expect(reopened.snapshot).toMatchObject({ stage: "asking" });
    expect(reopened.snapshot.current?.fieldIds).toEqual(["district"]);
  });

  it("reads an Aadhaar number back digit by digit", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "aadhaar" }).expect(200);
    const heard = turn(await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: aadhaarFrom("48219037551") }).expect(200));
    expect(heard.speech[0].text).toMatch(/\d \d \d \d, \d \d \d \d, \d \d \d \d/);
  });

  it("works with typed answers when speech is off", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    const typed = turn(await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: "रमेश कुमार शर्मा" }).expect(200));
    expect(typed.transcript).toBeNull();
    expect(typed.snapshot.stage).toBe("confirming");
  });
});

describe("all six languages", () => {
  it("runs the whole flow for a Kannada speaker filling a Bengali form, with audio per language", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);

    const detected = turn(await say(ctx, `/api/sessions/${id}/language/detect`, "ರಮೇಶ್ ಕುಮಾರ್").expect(200));
    expect(detected.snapshot).toMatchObject({ stage: "language_confirm", candidateLang: "kn" });
    expect(detected.speech[0].text).toContain("ಕನ್ನಡ");

    const confirmed = turn(await say(ctx, `/api/sessions/${id}/language/confirm`, "ಹೌದು").expect(200));
    expect(confirmed.snapshot).toMatchObject({ stage: "form_language", lang: "kn" });
    expect(confirmed.speech[0].audio?.url).toBe("/audio/_system/kn/chooseOutput.mp3");

    const formLanguage = turn(await say(ctx, `/api/sessions/${id}/form-language`, "ಬಂಗಾಳಿ").expect(200));
    expect(formLanguage.snapshot).toMatchObject({ stage: "form_select", formLang: "bn" });

    const forms = await request(ctx.app).get("/api/forms?userLang=kn&formLang=bn").expect(200);
    expect(forms.body.data).toHaveLength(3);

    const started = turn(await say(ctx, `/api/sessions/${id}/form`, "ವಿದ್ಯಾರ್ಥಿವೇತನ").expect(200));
    expect(started.snapshot).toMatchObject({ stage: "asking", formId: "scholarship" });
    expect(started.speech[0]).toMatchObject({ lang: "kn" });
    expect(started.speech[0].audio?.url).toBe("/audio/scholarship/kn/first_name.mp3");

    // The applicant answers in Kannada; the read-back is in Kannada too.
    const heard = turn(await say(ctx, `/api/sessions/${id}/answer`, "ರಮೇಶ್ ಕುಮಾರ್ ಶರ್ಮಾ").expect(200));
    expect(heard.snapshot.stage).toBe("confirming");
    expect(heard.speech[0].text).toContain("ನೀವು ಹೇಳಿದ್ದು");
    const done = turn(await say(ctx, `/api/sessions/${id}/confirm`, "ಸರಿ").expect(200));
    expect([done.snapshot.answers.first_name, done.snapshot.answers.middle_name, done.snapshot.answers.last_name].map((a) => a.user)).toEqual(["ರಮೇಶ್", "ಕುಮಾರ್", "ಶರ್ಮಾ"]);

    // Each language gets its own folder of question audio.
    await ctx.container.speech.idle();
    expect(fs.existsSync(path.join(ctx.audioDir, "scholarship", "kn", "dob.mp3"))).toBe(true);
    expect(fs.existsSync(path.join(ctx.audioDir, "scholarship", "bn", "dob.mp3"))).toBe(true);

    // The printed form is in Bengali.
    const page = (await request(ctx.app).get(`/api/sessions/${id}/document?pane=form`).expect(200)).text;
    expect(page).toContain("বৃত্তির আবেদন");
    for (const part of ["ರಮೇಶ್", "ಕುಮಾರ್", "ಶರ್ಮಾ"]) expect(page).toContain(part);
  });

  it("tells Marathi from Hindi by Sarvam's label when the script is the same", async () => {
    ctx = makeApp();
    ctx.stt.languageCode = "mr-IN";
    const id = await newSession(ctx);
    const detected = turn(await say(ctx, `/api/sessions/${id}/language/detect`, "रमेश कुमार").expect(200));
    expect(detected.snapshot.candidateLang).toBe("mr");
  });

  it("serves every form in every language with the right script on the sheet", async () => {
    ctx = makeApp();
    for (const [lang, word] of [["mr", "भाग"], ["bn", "অংশ"], ["kn", "ಭಾಗ"]] as const) {
      const res = await request(ctx.app).get(`/api/forms/income-certificate/${lang}`).expect(200);
      expect(res.body.data.html).toContain(word);
      expect(res.body.data.fields).toHaveLength(11);
    }
  });
});

describe("going back", () => {
  it("clears what came after the step that is revisited", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx);
    await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: "रमेश कुमार" }).expect(200);
    await request(ctx.app).post(`/api/sessions/${id}/confirm`).send({ decision: "yes" }).expect(200);

    const toForms = turn(await request(ctx.app).post(`/api/sessions/${id}/rewind`).send({ step: "form_select" }).expect(200));
    expect(toForms.snapshot).toMatchObject({ stage: "form_select", formId: null, answers: {}, lang: "hi", formLang: "en" });
    expect(toForms.speech[0].audio?.url).toBe("/audio/_system/hi/chooseForm.mp3");

    const toFormLanguage = turn(await request(ctx.app).post(`/api/sessions/${id}/rewind`).send({ step: "form_language" }).expect(200));
    expect(toFormLanguage.snapshot).toMatchObject({ stage: "form_language", formLang: null, lang: "hi" });

    const toLanguage = turn(await request(ctx.app).post(`/api/sessions/${id}/rewind`).send({ step: "language" }).expect(200));
    expect(toLanguage.snapshot).toMatchObject({ stage: "language_detect", lang: null, candidateLang: null });
  });

  it("cannot jump forward past a choice that was never made", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    await request(ctx.app).post(`/api/sessions/${id}/rewind`).send({ step: "form_language" }).expect(409);
  });
});

describe("a smarter interpreter fills several fields from one answer", () => {
  it("asks fields in the same askGroup together and fills each from its own part", async () => {
    // A scripted stand-in for the language model: it splits a full name into three fields.
    const interpreter: AnswerInterpreter = {
      smart: true,
      async interpret({ fields }): Promise<TurnInterpretation> {
        const parts = ["Ramesh", "Kumar", "Sharma"];
        return {
          intent: "answer",
          confidence: 0.9,
          clarification: null,
          readings: fields.map((field, i) => ({ fieldId: field.id, value: parts[i], formValue: parts[i], optionId: null, number: null, digits: null })),
        };
      },
      async classifyYesNo() {
        return "yes";
      },
    };
    ctx = makeApp({ interpreter });
    // Group the first three fields of a copy of the form.
    const forms = ctx.container.forms;
    for (const lang of ["hi", "en"] as const) {
      const variant = forms.find("domicile-certificate", lang)!;
      // The sample forms hold a single name field; reuse three text fields as name parts.
      for (const fieldId of ["applicant_name", "father_name", "district"]) {
        const field = variant.fields.find((f) => f.id === fieldId)!;
        field.askGroup = "name";
        field.type = "text";
      }
    }
    const { id, started } = await toFirstQuestion(ctx);
    // The three grouped fields are one question, so the form has two fewer questions than fields.
    expect(started.snapshot.current?.fieldIds).toEqual(["applicant_name", "father_name", "district"]);
    expect(ctx.container.conversation.get(id).progress.total).toBe(9);
    const heard = turn(await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: "Ramesh Kumar Sharma" }).expect(200));
    expect(Object.keys(heard.snapshot.pending!.answers).sort()).toEqual(["applicant_name", "district", "father_name"]);
    expect(heard.speech[0].text).toMatch(/: Ramesh, .+: Kumar, .+: Sharma/);
    const confirmed = turn(await request(ctx.app).post(`/api/sessions/${id}/confirm`).send({ decision: "yes" }).expect(200));
    expect(confirmed.snapshot.answers.father_name.user).toBe("Kumar");
    expect(confirmed.snapshot.answers.district.user).toBe("Sharma");
  });
});

describe("API surface", () => {
  it("reports health and capabilities", async () => {
    ctx = makeApp();
    const res = await request(ctx.app).get("/api/health").expect(200);
    expect(res.body.data).toMatchObject({ status: "ok", capabilities: { stt: true, tts: true, llm: false }, forms: 3 });
  });

  it("serves a public form variant without the extraction prompts, and the shared stylesheet", async () => {
    ctx = makeApp();
    const res = await request(ctx.app).get("/api/forms/scholarship/gu").expect(200);
    expect(res.body.data.html).toContain('id="f-first_name"');
    expect(res.body.data.fields[0]).not.toHaveProperty("extraction");
    expect(res.body.data.fields[0]).not.toHaveProperty("question");
    const css = await request(ctx.app).get("/api/forms/styles.css").expect(200);
    expect(css.headers["content-type"]).toContain("text/css");
    expect(css.text).toContain(".fs-sheet");
  });

  it("returns a clear error for an expired or unknown session, bad input and unknown routes", async () => {
    ctx = makeApp();
    const missing = await request(ctx.app).get("/api/sessions/6f1b3f7e-8c1d-4a52-9c0e-0f6a0f2d9a11").expect(404);
    expect(missing.body.error.code).toBe("session_not_found");
    await request(ctx.app).get("/api/sessions/not-a-uuid").expect(400);
    const bad = await request(ctx.app).post(`/api/sessions/${await newSession(ctx)}/language`).send({ lang: "xx" }).expect(400);
    expect(bad.body.error.code).toBe("validation_error");
    await request(ctx.app).get("/api/nothing").expect(404);
  });

  it("deletes a session and all of its answers", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    await request(ctx.app).delete(`/api/sessions/${id}`).expect(204);
    await request(ctx.app).get(`/api/sessions/${id}`).expect(404);
  });

  it("transcribes and synthesizes through the plain speech endpoints", async () => {
    ctx = makeApp();
    const t = await request(ctx.app).post("/api/speech/transcribe").field("lang", "hi").attach("audio", speak("नमस्ते"), { filename: "a.webm", contentType: "audio/webm" }).expect(200);
    expect(t.body.data.transcript).toBe("नमस्ते");
    const s = await request(ctx.app).post("/api/speech/synthesize").send({ text: "Hello", lang: "en" }).expect(200);
    expect(Buffer.from(s.body.data.audio.base64, "base64").toString()).toContain("Hello");
  });
});

describe("correcting an answer", () => {
  const address = (value: string) => ({
    intent: "answer" as const,
    readings: [{ fieldId: "address", value, formValue: value, optionId: null, number: null, digits: null }],
    confidence: 1,
    clarification: null,
  });

  /** Stands in for the language model: swaps the building name in the earlier reading. */
  const interpreter: AnswerInterpreter = {
    smart: true,
    async interpret({ transcript, previous }) {
      const earlier = previous?.address;
      if (!earlier) return address(transcript);
      return address(earlier.replace("Shanti", transcript.split(" ").at(-1)!));
    },
    async classifyYesNo(text) {
      return text.startsWith("no") ? "no" : "unclear";
    },
  };

  async function toAddressReadBack() {
    ctx = makeApp({ interpreter });
    const { id } = await toFirstQuestion(ctx!);
    await request(ctx!.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "address" }).expect(200);
    await say(ctx!, `/api/sessions/${id}/answer`, "12 Shanti Heights").expect(200);
    return id;
  }

  it("applies a correction said together with 'no' and reads it back", async () => {
    const id = await toAddressReadBack();
    const fixed = turn(await say(ctx!, `/api/sessions/${id}/confirm`, "no it is Shivam").expect(200));
    expect(fixed.snapshot.stage).toBe("confirming");
    expect(fixed.snapshot.pending?.answers.address.user).toBe("12 Shivam Heights");
    expect(fixed.snapshot.answers).toEqual({});
  });

  it("after a plain 'no' asks only for the wrong part and keeps the rest", async () => {
    const id = await toAddressReadBack();
    const no = turn(await say(ctx!, `/api/sessions/${id}/confirm`, "नहीं").expect(200));
    expect(no).toMatchObject({ notice: "correct_it", listen: true });
    expect(no.speech).toHaveLength(1);
    expect(no.speech[0].fieldId).toBeUndefined();
    const fixed = turn(await say(ctx!, `/api/sessions/${id}/answer`, "Shivam").expect(200));
    expect(fixed.snapshot.pending?.answers.address.user).toBe("12 Shivam Heights");
  });
});

describe("saying an Aadhaar number", () => {
  async function toAadhaar() {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx!);
    await request(ctx!.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "aadhaar" }).expect(200);
    return id;
  }

  it("collects it four digits at a time", async () => {
    const id = await toAadhaar();
    const number = aadhaarFrom("48219037551");
    const first = turn(await say(ctx!, `/api/sessions/${id}/answer`, number.slice(0, 4)).expect(200));
    expect(first).toMatchObject({ notice: "more_digits", listen: true });
    await say(ctx!, `/api/sessions/${id}/answer`, `${number.slice(4, 8)}.`).expect(200);
    const last = turn(await say(ctx!, `/api/sessions/${id}/answer`, number.slice(8)).expect(200));
    expect(last.snapshot.stage).toBe("confirming");
    expect(last.snapshot.pending?.answers.aadhaar.user).toBe(number);
  });

  it("says why a wrong number is refused", async () => {
    const id = await toAadhaar();
    const bad = turn(await say(ctx!, `/api/sessions/${id}/answer`, "7018 6655 2345").expect(200));
    expect(bad.snapshot.stage).toBe("asking");
    expect(bad.speech[0].text).toContain("7 0 1 8, 6 6 5 5, 2 3 4 5");
    expect(bad.speech[0].text).toContain("आधार");
  });
});

describe("the first screen", () => {
  it("asks for the language in Hindi, English, Gujarati and Kannada, then listens", async () => {
    ctx = makeApp();
    const id = await newSession(ctx);
    const greeted = turn(await request(ctx.app).post(`/api/sessions/${id}/rewind`).send({ step: "language" }).expect(200));
    expect(greeted.snapshot.stage).toBe("language_detect");
    expect(greeted.speech.map((item) => item.audio?.url)).toEqual(["hi", "en", "gu", "kn"].map((lang) => `/audio/_system/${lang}/sayLanguage.mp3`));
    expect(greeted.listen).toBe(true);
  });
});

describe("context and reasons", () => {
  it("gives the model confirmed answers, but never Aadhaar or mobile, and passes on its reason", async () => {
    const seen: (Record<string, string> | undefined)[] = [];
    ctx = makeApp({
      interpreter: {
        smart: true,
        async interpret({ transcript, fields, known }) {
          seen.push(known);
          if (fields[0].id === "district") return { intent: "needs_clarification", readings: [], confidence: 0, clarification: "Which district is that in?" };
          return { intent: "answer", readings: [{ fieldId: fields[0].id, value: transcript, formValue: transcript, optionId: null, number: null, digits: null }], confidence: 1, clarification: null };
        },
        async classifyYesNo() {
          return "unclear" as const;
        },
      },
    });
    const { id } = await toFirstQuestion(ctx);
    const fill = async (fieldId: string, words: string) => {
      await request(ctx!.app).post(`/api/sessions/${id}/goto`).send({ fieldId }).expect(200);
      await say(ctx!, `/api/sessions/${id}/answer`, words).expect(200);
      await request(ctx!.app).post(`/api/sessions/${id}/confirm`).send({ decision: "yes" }).expect(200);
    };
    await fill("address", "12 Nava Vadaj");
    await fill("mobile", "9876543210");
    await fill("aadhaar", aadhaarFrom("48219037551"));
    await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "district" }).expect(200);
    const asked = turn(await say(ctx, `/api/sessions/${id}/answer`, "Nava Vadaj").expect(200));
    expect(Object.values(seen.at(-1)!)).toEqual(["12 Nava Vadaj"]);
    expect(asked).toMatchObject({ notice: "not_understood", listen: true });
    expect(asked.speech[0].text).toBe("Which district is that in?");
  });
});

describe("a name with separate first, middle and last boxes", () => {
  it("fills all three from one answer and names each part in the read-back", async () => {
    ctx = makeApp();
    const { id, started } = await toFirstQuestion(ctx, "scholarship");
    expect(started.snapshot.current?.fieldIds).toEqual(["first_name", "middle_name", "last_name"]);
    const heard = turn(await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: "Rahul Ramesh Patel" }).expect(200));
    expect(heard.speech[0].text).toMatch(/: Rahul, .+: Ramesh, .+: Patel/);
  });

  it("leaves out a middle name that was not said, without asking for it again", async () => {
    ctx = makeApp();
    const { id } = await toFirstQuestion(ctx, "scholarship");
    await request(ctx.app).post(`/api/sessions/${id}/answer`).send({ text: "Rahul Patel" }).expect(200);
    const done = turn(await request(ctx.app).post(`/api/sessions/${id}/confirm`).send({ decision: "yes" }).expect(200));
    expect(done.snapshot.answers.middle_name).toBeUndefined();
    expect(done.snapshot.answers.last_name.user).toBe("Patel");
    expect(done.snapshot.progress.answered).toBe(1);
    expect(done.snapshot.current?.fieldIds).toEqual(["dob"]);
  });
});

describe("questions from the applicant", () => {
  const interpreter: AnswerInterpreter = {
    smart: true,
    async interpret({ transcript, fields, facts }) {
      if (transcript.includes("?")) return { intent: "question_back", readings: [], confidence: 1, clarification: facts!.split("\n")[2] };
      return { intent: "answer", readings: [{ fieldId: fields[0].id, value: transcript, formValue: transcript, optionId: null, number: null, digits: null }], confidence: 1, clarification: null };
    },
    async classifyYesNo() {
      return "unclear";
    },
  };

  it("answers from the form's facts, asks again, and does not count it as a failed try", async () => {
    ctx = makeApp({ interpreter });
    const { id } = await toFirstQuestion(ctx);
    for (let i = 0; i < 4; i++) {
      const reply = turn(await say(ctx, `/api/sessions/${id}/answer`, "what is the form ID?").expect(200));
      expect(reply).toMatchObject({ notice: "answered", listen: true });
      expect(reply.speech[0].text).toContain("12-A");
      expect(reply.speech[1].fieldId).toBe("applicant_name");
    }
  });

  it("answers a question asked instead of yes or no, and keeps waiting", async () => {
    ctx = makeApp({ interpreter });
    const { id } = await toFirstQuestion(ctx);
    await say(ctx, `/api/sessions/${id}/answer`, "Ramesh").expect(200);
    const reply = turn(await say(ctx, `/api/sessions/${id}/confirm`, "why do you need it?").expect(200));
    expect(reply).toMatchObject({ notice: "answered", listen: true });
    expect(reply.snapshot.stage).toBe("confirming");
    expect(reply.snapshot.pending?.answers.applicant_name.user).toBe("Ramesh");
  });
});

describe("an address that also answers district and PIN", () => {
  const reading = (fieldId: string, value: string) => ({ fieldId, value, formValue: value, optionId: null, number: null, digits: fieldId === "pin" ? value : null });

  /** "house | district | pin": whichever parts are present. */
  const interpreter: AnswerInterpreter = {
    smart: true,
    async interpret({ transcript, fields }) {
      const [first, second, third] = transcript.split("|").map((part) => part.trim());
      const said: Record<string, string | undefined> = fields.length > 1 ? { address: first, district: second, pin: third } : { [fields[0].id]: first };
      return { intent: "answer", readings: fields.filter((f) => said[f.id]).map((f) => reading(f.id, said[f.id]!)), confidence: 1, clarification: null };
    },
    async classifyYesNo() {
      return "unclear";
    },
  };

  async function atAddress() {
    ctx = makeApp({ interpreter });
    const { id } = await toFirstQuestion(ctx);
    await request(ctx.app).post(`/api/sessions/${id}/goto`).send({ fieldId: "address" }).expect(200);
    return id;
  }
  const answer = async (id: string, text: string) => turn(await request(ctx!.app).post(`/api/sessions/${id}/answer`).send({ text }).expect(200));
  const yes = async (id: string) => turn(await request(ctx!.app).post(`/api/sessions/${id}/confirm`).send({ decision: "yes" }).expect(200));

  it("fills all three, reads each back by name, and moves past them", async () => {
    const id = await atAddress();
    const heard = await answer(id, "12 Nava Vadaj | Ahmedabad | 382330");
    expect(heard.speech[0].text).toMatch(/: 12 Nava Vadaj, .+: Ahmedabad, .+: 3 8 2 3 3 0/);
    const done = await yes(id);
    expect(Object.keys(done.snapshot.answers).sort()).toEqual(["address", "district", "pin"]);
    expect(done.snapshot.current?.fieldIds).toEqual(["years"]);
  });

  it("asks only for the PIN when it was not said, or was not valid", async () => {
    const id = await atAddress();
    await answer(id, "12 Nava Vadaj | Ahmedabad | 000");
    const done = await yes(id);
    expect(done.snapshot.answers.pin).toBeUndefined();
    expect(done.snapshot.current?.fieldIds).toEqual(["pin"]);
  });

  it("takes a correction to the PIN alone at the yes or no step", async () => {
    const id = await atAddress();
    await answer(id, "12 Nava Vadaj | Ahmedabad | 382330");
    const fixed = turn(await say(ctx!, `/api/sessions/${id}/confirm`, "12 Nava Vadaj | | 382345").expect(200));
    expect(fixed.snapshot.pending?.answers).toMatchObject({ district: { user: "Ahmedabad" }, pin: { user: "382345" } });
  });
});

describe("filling from a card photo", () => {
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const reading = (fieldId: string, part: Partial<FieldReading>): FieldReading => ({ fieldId, value: null, formValue: null, optionId: null, number: null, digits: null, ...part });
  const text = (value: string) => ({ value, formValue: value });

  const interpreter: AnswerInterpreter = {
    smart: true,
    async interpret() {
      return { intent: "unclear", readings: [], confidence: 0, clarification: null };
    },
    async classifyYesNo() {
      return "unclear";
    },
    async readCard() {
      return {
        card: "aadhaar",
        readings: [
          reading("first_name", text("Rahul")),
          reading("last_name", text("Patel")),
          reading("dob", { value: "13/05/2004" }),
          reading("gender", { optionId: "male" }),
          reading("aadhaar", { digits: aadhaarFrom("48219037551") }),
          reading("pin", { digits: "000" }),
        ],
      };
    },
  };

  async function upload() {
    ctx = makeApp({ interpreter });
    const { id } = await toFirstQuestion(ctx, "scholarship");
    const read = turn(await request(ctx.app).post(`/api/sessions/${id}/card`).attach("card", JPEG, "front.jpg").expect(200));
    return { id, read };
  }
  const decide = async (id: string, decision: "yes" | "no") => turn(await request(ctx!.app).post(`/api/sessions/${id}/confirm`).send({ decision }).expect(200));

  it("shows what was read and stores it only after a yes", async () => {
    const { id, read } = await upload();
    expect(read.snapshot.stage).toBe("confirming");
    expect(read.snapshot.pending?.fromCard).toBe(true);
    expect(read.snapshot.pending?.answers.pin).toBeUndefined(); // failed its check
    expect(read.snapshot.answers).toEqual({});
    expect(read.speech[0].text).not.toContain("Rahul");

    const done = await decide(id, "yes");
    expect(done.snapshot.answers.first_name.user).toBe("Rahul");
    // The name and date are filled, so the next question is the first one the card did not answer.
    expect(done.snapshot.current?.fieldIds).toEqual(["father_name"]);
  });

  it("keeps nothing after a no", async () => {
    const { id } = await upload();
    const back = await decide(id, "no");
    expect(back.snapshot).toMatchObject({ stage: "asking", pending: null, answers: {} });
    expect(back.snapshot.current?.fieldIds).toEqual(["first_name", "middle_name", "last_name"]);
  });

  /** A second photo: the father's name, a different date, and no gender or Aadhaar. */
  const second = {
    card: "aadhaar" as const,
    readings: [reading("father_name", text("Ramesh Patel")), reading("dob", { value: "14/05/2004" })],
  };
  const secondUpload = async (id: string) => {
    const readCard = interpreter.readCard!;
    interpreter.readCard = async () => second;
    try {
      return turn(await request(ctx!.app).post(`/api/sessions/${id}/card`).attach("card", JPEG, "pan.jpg").expect(200));
    } finally {
      interpreter.readCard = readCard;
    }
  };

  it("adds a second card to the first, updating only what the second shows", async () => {
    const { id } = await upload();
    await decide(id, "yes");
    await secondUpload(id);
    const done = await decide(id, "yes");
    expect(done.snapshot.answers).toMatchObject({ first_name: { user: "Rahul" }, gender: { form: "Male" }, father_name: { user: "Ramesh Patel" }, dob: { user: "14/05/2004" } });
  });

  it("merges a second card uploaded before the first was accepted, and a no returns to the first", async () => {
    const { id } = await upload();
    const both = await secondUpload(id);
    expect(both.snapshot.pending?.answers).toMatchObject({ first_name: { user: "Rahul" }, father_name: { user: "Ramesh Patel" }, dob: { user: "14/05/2004" } });

    const back = await decide(id, "no");
    expect(back.snapshot.stage).toBe("confirming");
    expect(back.snapshot.pending?.answers.dob.user).toBe("13/05/2004");
    expect(back.snapshot.pending?.answers.father_name).toBeUndefined();
  });

  const post = async (id: string, path: string, body: object) => turn(await request(ctx!.app).post(`/api/sessions/${id}/${path}`).send(body).expect(200));

  it("keeps the rest of the document while one box is changed", async () => {
    const { id } = await upload();
    const editing = await post(id, "goto", { fieldId: "dob" });
    expect(editing.snapshot.current?.fieldIds).toEqual(["dob"]);
    expect(editing.snapshot.card?.first_name.user).toBe("Rahul");
    expect(editing.snapshot.answers).toEqual({});

    const skipped = await post(id, "skip", {});
    expect(skipped.snapshot.stage).toBe("confirming");
    expect(skipped.snapshot.pending?.answers.dob.user).toBe("13/05/2004");
  });

  it("stores the changed box on its yes, then asks about the rest of the document", async () => {
    const { id } = await upload();
    await post(id, "goto", { fieldId: "aadhaar" });
    const number = aadhaarFrom("23456789012");
    const readBack = await post(id, "answer", { text: number });
    expect(readBack.snapshot.card?.first_name.user).toBe("Rahul");

    const stored = await decide(id, "yes");
    expect(stored.snapshot.answers).toEqual({ aadhaar: { user: number, form: number } });
    expect(stored.snapshot.pending).toMatchObject({ fromCard: true });
    expect(stored.snapshot.pending?.answers.aadhaar).toBeUndefined();
    expect(stored.snapshot.pending?.answers.first_name.user).toBe("Rahul");

    const done = await decide(id, "yes");
    expect(done.snapshot.answers).toMatchObject({ aadhaar: { user: number }, first_name: { user: "Rahul" }, dob: { user: "13/05/2004" } });
  });

  const answerWith = async (id: string, readings: FieldReading[]) => {
    const interpret = interpreter.interpret;
    interpreter.interpret = async () => ({ intent: "correction", readings, confidence: 1, clarification: null });
    try {
      return await post(id, "answer", { text: "my name is different" });
    } finally {
      interpreter.interpret = interpret;
    }
  };

  it("updates all the name boxes when any one of them is tapped", async () => {
    const { id } = await upload();
    const editing = await post(id, "goto", { fieldId: "first_name" });
    expect(editing.snapshot.current?.fieldIds).toEqual(["first_name", "middle_name", "last_name"]);
    await answerWith(id, [reading("first_name", text("Mohammad Arif")), reading("middle_name", text("Lakshminarayan")), reading("last_name", text("Shaikh"))]);
    const stored = await decide(id, "yes");
    expect(stored.snapshot.answers).toMatchObject({ first_name: { user: "Mohammad Arif" }, middle_name: { user: "Lakshminarayan" }, last_name: { user: "Shaikh" } });
    expect(Object.keys(stored.snapshot.pending!.answers)).toEqual(["dob", "gender", "aadhaar"]);
  });

  it("keeps the other name parts when only one is said", async () => {
    const { id } = await upload();
    await post(id, "goto", { fieldId: "middle_name" });
    const readBack = await answerWith(id, [reading("middle_name", text("Lakshminarayan"))]);
    expect(readBack.snapshot.pending?.answers).toMatchObject({ first_name: { user: "Rahul" }, middle_name: { user: "Lakshminarayan" }, last_name: { user: "Patel" } });
  });

  it("keeps the document's spelling when a name is said again, but not when it is typed", async () => {
    const { id } = await upload();
    await post(id, "goto", { fieldId: "first_name" });
    const readings = [reading("first_name", text("Rahul")), reading("last_name", text("Patil"))];
    const typed = await answerWith(id, readings);
    expect(typed.snapshot.pending?.answers.last_name.user).toBe("Patil");

    await post(id, "goto", { fieldId: "first_name" });
    const interpret = interpreter.interpret;
    interpreter.interpret = async () => ({ intent: "answer", readings: [reading("first_name", text("Rahool")), reading("last_name", text("Pattel"))], confidence: 1, clarification: null });
    try {
      const spoken = turn(await request(ctx!.app).post(`/api/sessions/${id}/answer`).attach("audio", Buffer.from("Rahool Pattel"), { filename: "a.webm", contentType: "audio/webm" }).expect(200));
      expect(spoken.snapshot.pending?.answers.last_name.user).toBe("Patel");
    } finally {
      interpreter.interpret = interpret;
    }
  });

  it("re-divides a spoken name between the boxes with the document's spelling", async () => {
    const { id } = await upload();
    const interpret = interpreter.interpret;
    const reply = (first: string, middle: string, last: string) => async () => ({
      intent: "answer" as const,
      readings: [reading("first_name", text(first)), reading("middle_name", text(middle)), reading("last_name", text(last))],
      confidence: 1,
      clarification: null,
    });
    const say = async (words: string) =>
      turn(await request(ctx!.app).post(`/api/sessions/${id}/answer`).attach("audio", Buffer.from(words), { filename: "a.webm", contentType: "audio/webm" }).expect(200));
    try {
      await post(id, "goto", { fieldId: "first_name" });
      await answerWith(id, [reading("first_name", text("Mohammed")), reading("middle_name", text("Sahal Sarfraznawaz")), reading("last_name", text("Shaikh"))]);
      await post(id, "confirm", { text: "yes" });

      await post(id, "goto", { fieldId: "first_name" });
      interpreter.interpret = reply("Med Sahal", "Sarfaraz Nawaz", "Sheikh");
      const spoken = await say("It's Muhammad, M-E-D, Sahal. Sarfaraz Nawaz. Sheikh");
      expect(spoken.snapshot.pending?.answers).toMatchObject({ first_name: { user: "Mohammed Sahal" }, middle_name: { user: "Sarfraznawaz" }, last_name: { user: "Shaikh" } });
    } finally {
      interpreter.interpret = interpret;
    }
  });

  it("drops the document only on a plain no", async () => {
    const { id } = await upload();
    const long = await post(id, "confirm", { text: "that date of birth is wrong" });
    expect(long.snapshot.stage).toBe("confirming");
    expect(long.snapshot.pending?.answers.first_name.user).toBe("Rahul");
    expect((await post(id, "confirm", { text: "no" })).snapshot.pending).toBeNull();
  });

  it("does not read a document the form does not take", async () => {
    ctx = makeApp({ interpreter: { ...interpreter, readCard: async () => ({ card: "pan" as const, readings: second.readings }) } });
    const { id } = await toFirstQuestion(ctx, "scholarship");
    const read = turn(await request(ctx.app).post(`/api/sessions/${id}/card`).attach("card", JPEG, "pan.jpg").expect(200));
    expect(read.notice).toBe("card_unreadable");
    expect(read.snapshot.pending).toBeNull();
  });

  it("refuses a file that is not an image, and says so when cards cannot be read", async () => {
    ctx = makeApp({ interpreter });
    const { id } = await toFirstQuestion(ctx);
    const bad = await request(ctx.app).post(`/api/sessions/${id}/card`).attach("card", Buffer.from("%PDF-1.7"), "card.jpg").expect(400);
    expect(bad.body.error.code).toBe("not_an_image");
    await ctx.cleanup();

    ctx = makeApp();
    const plain = await toFirstQuestion(ctx);
    expect(plain.started.snapshot.capabilities.cards).toBe(false);
    const off = await request(ctx.app).post(`/api/sessions/${plain.id}/card`).attach("card", JPEG, "front.jpg").expect(503);
    expect(off.body.error.code).toBe("cards_unavailable");
  });
});
