import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase/config";
import { formatFirebaseDateTime } from "@/lib/formatters/br";
import { tenantCollectionPath } from "@/lib/firebase/paths";
import type { AccountReceivable } from "../types/accountReceivableTypes";

const collectionName = "accountsReceivable";

export async function listAccountsReceivable(tenantId: string): Promise<AccountReceivable[]> {
  if (!firebaseReady || !db) return [];
  const snapshot = await getDocs(query(collection(db, tenantCollectionPath(tenantId, collectionName)), orderBy("dueDate")));
  return snapshot.docs.map((item) => {
    const data = item.data();
    return { id: item.id, ...data, receivedAt: formatFirebaseDateTime(data.receivedAt) } as AccountReceivable;
  });
}

export async function createAccountReceivable(tenantId: string, account: Omit<AccountReceivable, "id">) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para salvar o recebimento.");
  return addDoc(collection(db, tenantCollectionPath(tenantId, collectionName)), { ...account, tenantId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function createAccountsReceivable(tenantId: string, accounts: Omit<AccountReceivable, "id">[]) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para salvar os recebimentos.");
  const firestore = db;
  const batch = writeBatch(firestore);
  const ids: string[] = [];
  accounts.forEach((account) => {
    const ref = doc(collection(firestore, tenantCollectionPath(tenantId, collectionName)));
    ids.push(ref.id);
    batch.set(ref, { ...account, tenantId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  });
  await batch.commit();
  return ids;
}

export async function updateAccountReceivable(tenantId: string, accountId: string, account: Partial<AccountReceivable>) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para atualizar o recebimento.");
  await updateDoc(doc(db, tenantCollectionPath(tenantId, collectionName), accountId), { ...account, updatedAt: serverTimestamp() });
}

export async function deleteAccountReceivable(tenantId: string, accountId: string) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para remover o recebimento.");
  await deleteDoc(doc(db, tenantCollectionPath(tenantId, collectionName), accountId));
}

export async function markAccountReceivableAsReceived(tenantId: string, accountId: string, data: Pick<AccountReceivable, "destinationAccount" | "receivedAmount" | "receivedAt" | "receivedDate" | "receivedPaymentMethod" | "remainingAmount" | "paymentMethod" | "status" | "receiptName" | "receiptPath" | "receiptUrl">) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para registrar o recebimento.");
  await updateDoc(doc(db, tenantCollectionPath(tenantId, collectionName), accountId), { ...data, updatedAt: serverTimestamp() });
}

