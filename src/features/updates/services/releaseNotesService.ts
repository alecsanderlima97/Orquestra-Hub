import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase/config";
import { tenantCollectionPath } from "@/lib/firebase/paths";

const releaseStateField = "lastSeenReleaseId";

// Cópia local por usuário: usada quando o registro do usuário na empresa não existe
// (ex.: Admin Orquestra.cs) ou a gravação falha, para o aviso não reaparecer a cada acesso.
function localKey(userId: string) {
  return `orquestra-last-seen-release-${userId}`;
}

function readLocal(userId: string) {
  try { return window.localStorage.getItem(localKey(userId)) || ""; } catch { return ""; }
}

function writeLocal(userId: string, releaseId: string) {
  try { window.localStorage.setItem(localKey(userId), releaseId); } catch { /* sem armazenamento local */ }
}

export async function getLastSeenReleaseId(tenantId: string, userId: string) {
  const local = readLocal(userId);
  if (!firebaseReady || !db || !tenantId || !userId) return local;
  try {
    const snapshot = await getDoc(doc(db, tenantCollectionPath(tenantId, "users"), userId));
    return String(snapshot.data()?.[releaseStateField] || "") || local;
  } catch {
    return local;
  }
}

/** Marcar a leitura nunca bloqueia o usuário: grava localmente e tenta sincronizar com o servidor. */
export async function markReleaseAsSeen(tenantId: string, userId: string, releaseId: string) {
  if (!userId || !releaseId) return;
  writeLocal(userId, releaseId);
  if (!firebaseReady || !db || !tenantId) return;
  try {
    await updateDoc(doc(db, tenantCollectionPath(tenantId, "users"), userId), {
      lastSeenReleaseAt: serverTimestamp(),
      [releaseStateField]: releaseId,
    });
  } catch {
    // Registro do usuário ausente ou sem conexão: a cópia local já evita o aviso repetido.
  }
}
