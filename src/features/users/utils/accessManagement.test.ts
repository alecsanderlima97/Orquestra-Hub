import { describe, expect, it } from "vitest";
import { canManageTenantAccess, isInviteDeletable, removalBlockReason } from "./accessManagement";

const tenant = { contactEmail: "dono@empresa.com", ownerId: "owner" };
const members = [
  { email: "dono@empresa.com", id: "owner", role: "Proprietário" },
  { email: "socio@empresa.com", id: "socio", role: "Proprietário" },
  { email: "fin@empresa.com", id: "fin", role: "Financeiro" },
];

describe("canManageTenantAccess", () => {
  it("permite dono, Proprietário e admin da plataforma", () => {
    expect(canManageTenantAccess({ role: "Proprietário", uid: "owner" }, tenant)).toBe(true);
    expect(canManageTenantAccess({ role: "Proprietário", uid: "socio" }, tenant)).toBe(true);
    expect(canManageTenantAccess({ email: "orquestracs@gmail.com", uid: "x" }, tenant)).toBe(true);
  });
  it("nega Financeiro, Consulta e quem não pertence à empresa", () => {
    expect(canManageTenantAccess({ role: "Financeiro", uid: "fin" }, tenant)).toBe(false);
    expect(canManageTenantAccess({ role: "Consulta", uid: "c" }, tenant)).toBe(false);
    expect(canManageTenantAccess({ email: "dono@empresa.com", emailVerified: true, uid: "fora" }, tenant)).toBe(false);
  });
});

describe("removalBlockReason", () => {
  const caller = { role: "Proprietário", uid: "socio" };
  it("permite remover Financeiro", () => {
    expect(removalBlockReason(caller, tenant, members[2], members)).toBeNull();
  });
  it("bloqueia remover a si mesmo, o dono e o responsável principal", () => {
    expect(removalBlockReason(caller, tenant, members[1], members)).toMatch(/próprio/);
    expect(removalBlockReason(caller, tenant, members[0], members)).toMatch(/dono/);
    expect(removalBlockReason(caller, { contactEmail: "fin@empresa.com" }, members[2], members)).toMatch(/responsável/);
  });
  it("bloqueia remover o último Proprietário", () => {
    const only = [{ id: "a", role: "Proprietário" }, { id: "b", role: "Financeiro" }];
    expect(removalBlockReason({ email: "orquestracs@gmail.com", uid: "adm" }, {}, only[0], only)).toMatch(/pelo menos um/);
  });
  it("trata usuário inexistente", () => {
    expect(removalBlockReason(caller, tenant, null, members)).toMatch(/não encontrado/);
  });
});

describe("isInviteDeletable", () => {
  const now = 1_000_000;
  it("só exclui convites encerrados", () => {
    expect(isInviteDeletable({ status: "Cancelado" }, now)).toBe(true);
    expect(isInviteDeletable({ status: "Usado" }, now)).toBe(true);
    expect(isInviteDeletable({ expiresAtMillis: now - 1, status: "Ativo" }, now)).toBe(true);
    expect(isInviteDeletable({ expiresAtMillis: now + 1, status: "Ativo" }, now)).toBe(false);
  });
});
