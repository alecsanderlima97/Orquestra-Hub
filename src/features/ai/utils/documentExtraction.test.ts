import { describe, expect, it } from "vitest";
import { extractionSchema, normalizePurchaseExtraction, normalizeSupplierExtraction } from "./documentExtraction";

const nbsp = (value: string) => value.replace(/ /g, " ");

describe("normalizePurchaseExtraction", () => {
  it("converte valores, datas e regras do boleto para o formato do sistema", () => {
    const result = normalizePurchaseExtraction({
      dailyInterestAmount: "",
      dailyInterestPercent: "0.33%",
      description: "  Vestidos,   calças ",
      dueDates: ["10/07/2026", "2026-06-10", "lixo", "2026-06-10"],
      invoiceNumber: "nf 1003",
      issueDate: "08/06/2026",
      lateFeeAmount: "0",
      lateFeePercent: "2,00",
      protestAfterDays: "5 dias",
      supplierDocument: "12345678000190",
      supplierName: "Mister Multimarcas",
      total: "15.000,00",
    });
    expect(nbsp(result.total)).toBe("R$ 15.000,00");
    expect(result.issueDate).toBe("2026-06-08");
    expect(result.dueDates).toEqual(["2026-06-10", "2026-07-10"]);
    expect(result.invoiceNumber).toBe("NF 1003");
    expect(result.description).toBe("Vestidos, calças");
    expect(result.dailyInterestPercent).toBe("0,33");
    expect(result.lateFeePercent).toBe("2,00");
    expect(result.lateFeeAmount).toBe("");
    expect(result.protestAfterDays).toBe("5");
    expect(result.supplierDocument).toBe("12.345.678/0001-90");
  });
});

describe("normalizeSupplierExtraction", () => {
  it("descarta e-mail e telefone inválidos e formata CNPJ", () => {
    const result = normalizeSupplierExtraction({ document: "123", email: "nao-e-email", name: " Loja X ", phone: "1599847" });
    expect(result).toMatchObject({ document: "", email: "", name: "Loja X", phone: "" });
    expect(normalizeSupplierExtraction({ phone: "15998478705" }).phone).toBe("(15) 99847-8705");
  });
});

describe("extractionSchema", () => {
  it("exige todos os campos (modo estrito)", () => {
    const schema = extractionSchema("purchase") as { required: string[]; properties: Record<string, unknown> };
    expect(schema.required.sort()).toEqual(Object.keys(schema.properties).sort());
  });
});
