import { describe, expect, it } from "vitest";
import { isSpelledOut, keepSpelling, soundKey } from "../src/domain/spelling";

const name = (user: string, form = user) => ({ user, form });

describe("keeping a name's spelling", () => {
  const onForm = [name("Mohammad Arif", "ಮೊಹಮ್ಮದ್ ಆರಿಫ್"), name("Lakshminarayan", "ಲಕ್ಷ್ಮೀನಾರಾಯಣ"), name("Shaikh", "ಶೇಖ್")];

  it("writes a name that sounds the same the way it is already written", () => {
    expect(keepSpelling(name("Sheikh", "ಶೆಇಖ್"), onForm)).toEqual(onForm[2]);
    expect(keepSpelling(name("Lakshmi Narayan", "ಲಕ್ಷ್ಮೀ ನಾರಾಯಣ"), onForm)).toEqual(onForm[1]);
    expect(keepSpelling(name("Muhammad Arif", "ಮುಹಮ್ಮದ್ ಅರಿಫ್"), onForm)).toEqual(onForm[0]);
  });

  it("keeps the known parts and takes the new ones", () => {
    expect(keepSpelling(name("Sheikh Ahmed", "ಶೇಖ್ ಅಹ್ಮದ್"), onForm)).toEqual(name("Shaikh Ahmed", "ಶೇಖ್ ಅಹ್ಮದ್"));
  });

  it("changes a name that sounds different", () => {
    for (const [old, said] of [["Patel", "Patil"], ["Tanu", "Tina"], ["Amit", "Amita"]]) {
      expect(keepSpelling(name(said), [name(old)])).toEqual(name(said));
    }
    expect(soundKey("शेख़")).toBe(soundKey("शेख"));
  });

  it("notices a name spelled out letter by letter", () => {
    expect(isSpelledOut("Sheikh, S H E I K H")).toBe(true);
    expect(isSpelledOut("my name is Arif Shaikh")).toBe(false);
  });
});
