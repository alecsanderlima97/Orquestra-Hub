import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { plans } from "@/features/plans/planRules";
import { DEFAULT_SUBSCRIPTION_GRACE_DAYS } from "@/features/billing/subscriptionRules";

const rules = readFileSync("firestore.rules", "utf8");

/** As regras repetem os valores dos planos. Se mudar aqui e não lá, a criação de empresa seria recusada. */
describe("firestore.rules acompanha os planos", () => {
  it.each(Object.values(plans))("créditos e preço do $label", (plan) => {
    const [, credits] = rules.match(/function planCredits\(planId\) \{(.*)\}/) || [];
    const [, prices] = rules.match(/function planPrice\(planId\) \{(.*)\}/) || [];
    expect(credits).toMatch(new RegExp(`'${plan.id}': ${plan.initialAiCredits}[,}]`));
    expect(prices).toContain(`'${plan.id}': '${plan.price}'`);
  });

  it("tolerância padrão", () => expect(rules).toContain(`invite.get('graceDays', ${DEFAULT_SUBSCRIPTION_GRACE_DAYS})`));
});
