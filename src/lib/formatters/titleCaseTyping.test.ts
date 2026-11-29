import { describe, expect, it } from "vitest";
import { toTitleCaseTypingBR } from "./br";

describe("toTitleCaseTypingBR", () => {
  it("mantém o espaço durante a digitação", () => {
    expect(toTitleCaseTypingBR("cartão ")).toBe("Cartão ");
    expect(toTitleCaseTypingBR("cartão sicredi")).toBe("Cartão Sicredi");
    expect(toTitleCaseTypingBR("banco do brasil")).toBe("Banco do Brasil");
  });
});
