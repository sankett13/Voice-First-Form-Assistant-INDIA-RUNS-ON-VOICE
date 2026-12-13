import { describe, expect, it } from "vitest";
import { keepNames, keepSpelling, soundKey } from "../src/domain/spelling";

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
});

describe("editing a name read from a document", () => {
  const order = ["first_name", "middle_name", "last_name"];
  const boxes = (first: string, middle: string, last: string) => ({ first_name: name(first), middle_name: name(middle), last_name: name(last) });
  const card = boxes("Mohammed", "Sahal Sarfraznawaz", "Shaikh");
  const wanted = boxes("Mohammed Sahal", "Sarfraznawaz", "Shaikh");

  it("moves words between the boxes without changing their spelling", () => {
    for (const reply of [
      boxes("Muhammad Sahal", "Sarfaraz Nawaz", "Sheikh"),
      boxes("Mohammad Sahel", "Sarfraj Nawaz", "Sheikh"),
      boxes("Mohamed Sahal", "Sarfraz Nawaz", "Shaik"),
    ]) {
      expect(keepNames(order, reply, card, "my first name is Mohammed Sahal")).toEqual(wanted);
    }
  });

  it("keeps the spelling when the same boxes are said again", () => {
    expect(keepNames(order, boxes("Muhammad Sahal", "Sarfaraz Nawaz", "Sheikh"), wanted, "Muhammad Sahal Sarfaraz Nawaz Sheikh")).toEqual(wanted);
  });

  it("uses a few spelled letters as part of the name, not as the whole name", () => {
    for (const first of ["Med Sahal", "Muhammad Sahal", "Muhammed Sahal"]) {
      const reply = boxes(first, "Sarfraznawaz", "Shaikh");
      expect(keepNames(order, reply, card, "it's Muhammad, M-E-D, Sahal")).toEqual(wanted);
    }
  });

  it("changes only the spelled part of a name that is not on the document", () => {
    expect(keepNames(["first_name"], { first_name: name("Med") }, {}, "Muhammad, M E D")).toEqual({ first_name: name("Muhammed") });
  });

  it("takes a name that is spelled in full, and keeps the others", () => {
    const reply = boxes("Muhammad", "Sahal Sarfraznawaz", "Sheikh");
    expect(keepNames(order, reply, card, "Sheikh, S H E I K H")).toEqual(boxes("Mohammed", "Sahal Sarfraznawaz", "Sheikh"));
  });
});
