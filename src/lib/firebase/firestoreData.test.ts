import { describe, expect, it } from "vitest";
import { withoutUndefinedFields } from "./firestoreData";

describe("withoutUndefinedFields", () => {
  it("remove apenas campos undefined e preserva valores vazios", () => {
    expect(withoutUndefinedFields({ amount: "R$ 800,00", categoryColor: undefined, categoryId: undefined, categoryName: "", lateFeeAmount: "R$ 0,00" }))
      .toEqual({ amount: "R$ 800,00", categoryName: "", lateFeeAmount: "R$ 0,00" });
  });
});
