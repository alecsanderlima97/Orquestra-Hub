"use client";

import { Ban, Copy, RefreshCw, Trash2, UserMinus, UserPlus } from "lucide-react";
import { useState } from "react";
import { DEFAULT_LIST_LIMIT, ListVisibilityToggle } from "@/components/ui/ListVisibilityToggle";
import type { AppUser } from "@/features/auth/types/authTypes";
import type { Invite } from "../services/inviteService";
import { isInviteAvailable } from "../utils/accessRules";

type Props = {
  currentUserId: string;
  invites: Invite[];
  onCancelInvite: (code: string) => Promise<void>;
  onCreateInvite: (role: Invite["role"]) => Promise<void>;
  onDeleteInvites: (codes: string[]) => Promise<void>;
  onRemoveUser: (user: AppUser) => Promise<void>;
  onRoleChange: (id: string, role: AppUser["role"]) => void;
  userLimit: number;
  users: AppUser[];
};

export function UsersPanel({ currentUserId, invites, onCancelInvite, onCreateInvite, onDeleteInvites, onRemoveUser, onRoleChange, userLimit, users }: Props) {
  const [inviteRole, setInviteRole] = useState<Invite["role"]>("Financeiro");
  const [loading, setLoading] = useState(false);
  const [showAllInvites, setShowAllInvites] = useState(false);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const activeInviteCount = invites.filter((invite) => invite.status === "Ativo").length;
  const administrativeUsers = users.filter((user) => user.userType !== "end_user");
  const usedUsers = administrativeUsers.length + activeInviteCount;
  const limitReached = usedUsers >= userLimit;
  const closedInviteCodes = invites.filter((invite) => !isInviteAvailable(invite)).map((invite) => invite.code);
  const [busy, setBusy] = useState(false);
  async function runBusy(task: () => Promise<void>) {
    setBusy(true);
    try { await task(); } finally { setBusy(false); }
  }
  const visibleInvites = showAllInvites ? invites : invites.slice(0, DEFAULT_LIST_LIMIT);
  const visibleUsers = showAllUsers ? administrativeUsers : administrativeUsers.slice(0, DEFAULT_LIST_LIMIT);

  async function generate() {
    if (limitReached) return;
    setLoading(true);
    try {
      await onCreateInvite(inviteRole);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-semibold">Usuarios e permissoes</h3>
            <p className="mt-1 text-sm text-slate-500">Proprietario administra; Financeiro altera dados; Consulta apenas visualiza.</p>
          </div>
          <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${limitReached ? "bg-rose-100 text-rose-800" : "bg-cyan-50 text-cyan-800"}`}>
            Usuarios: {usedUsers} de {userLimit}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <select className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-100" disabled={limitReached} onChange={(event) => setInviteRole(event.target.value as Invite["role"])} value={inviteRole}>
            <option value="Proprietário">Proprietario</option>
            <option>Financeiro</option>
            <option>Consulta</option>
          </select>
          <button className="inline-flex h-10 items-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={loading || limitReached} onClick={generate} title={limitReached ? "Limite de usuarios do plano atingido" : "Gerar convite de usuario"} type="button">
            <UserPlus size={16} />
            {loading ? "Gerando..." : "Gerar convite"}
          </button>
        </div>
        {limitReached ? <p className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">Limite de usuarios do plano atingido. Cancele um convite ativo, remova um usuario ou altere o plano.</p> : null}
      </div>

      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">Convites</h4>
          {closedInviteCodes.length ? (
            <button className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60" disabled={busy} onClick={() => window.confirm(`Excluir ${closedInviteCodes.length} convite(s) encerrado(s)? Convites ativos não são afetados.`) && runBusy(() => onDeleteInvites(closedInviteCodes))} type="button">
              <Trash2 size={14} />
              Limpar encerrados ({closedInviteCodes.length})
            </button>
          ) : null}
        </div>
        <div className={showAllInvites && invites.length > DEFAULT_LIST_LIMIT ? "mt-3 max-h-[560px] space-y-2 overflow-y-auto pr-1" : "mt-3 space-y-2"}>
          {invites.length ? visibleInvites.map((invite) => (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-3" key={invite.code}>
              <div>
                <strong className="text-sm">{invite.code}</strong>
                <p className="text-xs text-slate-500">{invite.role} - {invite.status} - validade de 7 dias</p>
              </div>
              <div className="flex gap-2">
                {invite.status === "Ativo" ? <>
                  <button className="rounded-md border border-slate-200 bg-white p-2" onClick={() => navigator.clipboard.writeText(invite.code)} title="Copiar codigo" type="button"><Copy size={15} /></button>
                  <button className="rounded-md border border-slate-200 bg-white p-2 text-rose-700" onClick={() => onCancelInvite(invite.code)} title="Cancelar convite" type="button"><Ban size={15} /></button>
                </> : <>
                  <button className="rounded-md border border-slate-200 bg-white p-2" disabled={limitReached} onClick={() => onCreateInvite(invite.role)} title="Gerar novo convite" type="button"><RefreshCw size={15} /></button>
                  <button aria-label={`Excluir convite ${invite.code}`} className="rounded-md border border-slate-200 bg-white p-2 text-rose-700 disabled:opacity-60" disabled={busy} onClick={() => runBusy(() => onDeleteInvites([invite.code]))} title="Excluir convite" type="button"><Trash2 size={15} /></button>
                </>}
              </div>
            </div>
          )) : <p className="text-sm text-slate-500">Nenhum convite gerado.</p>}
        </div>
        <ListVisibilityToggle expanded={showAllInvites} onToggle={() => setShowAllInvites((current) => !current)} total={invites.length} />
      </div>

      <div className={showAllUsers && users.length > DEFAULT_LIST_LIMIT ? "max-h-[560px] divide-y divide-slate-100 overflow-y-auto" : "divide-y divide-slate-100"}>
        {visibleUsers.map((item) => (
          <div className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center" key={item.id}>
            <div>
              <strong>{item.name}</strong>
              <p className="text-sm text-slate-500">{item.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
            <select className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-100" disabled={item.id === currentUserId} onChange={(event) => onRoleChange(item.id, event.target.value as AppUser["role"])} title={item.id === currentUserId ? "Seu proprio perfil nao pode ser alterado aqui" : "Alterar permissao"} value={item.role === "Dono" ? "Proprietário" : item.role}>
              <option value="Proprietário">Proprietario</option>
              <option>Financeiro</option>
              <option>Consulta</option>
            </select>
            {item.id !== currentUserId ? (
              <button aria-label={`Remover acesso de ${item.name || item.email}`} className="inline-flex h-10 items-center gap-2 rounded-md border border-rose-200 bg-white px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60" disabled={busy} onClick={() => runBusy(() => onRemoveUser(item))} title="Remover acesso a esta empresa" type="button">
                <UserMinus size={15} />
                Remover
              </button>
            ) : null}
            </div>
          </div>
        ))}
      </div>
      <div className="px-5 pb-4">
        <ListVisibilityToggle expanded={showAllUsers} onToggle={() => setShowAllUsers((current) => !current)} total={administrativeUsers.length} />
      </div>
    </div>
  );
}
