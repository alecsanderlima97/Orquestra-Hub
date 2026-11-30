import { collection, getDocs, serverTimestamp, writeBatch, doc, updateDoc } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase/config";
import { tenantCollectionPath } from "@/lib/firebase/paths";
import type { AccountPayable } from "@/features/accounts-payable/types/accountPayableTypes";
import type { Purchase } from "../types/purchaseTypes";

export async function createPurchaseWithAccounts(
  tenantId: string,
  purchase: Omit<Purchase, "id">,
  accounts: Omit<AccountPayable, "id">[],
) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para salvar a compra.");
  const firestore = db;

  // Compra e parcelas no mesmo lote: ou salva tudo, ou nada (evita nota sem parcelas).
  const batch = writeBatch(firestore);
  const purchaseRef = doc(collection(firestore, tenantCollectionPath(tenantId, "purchases")));
  batch.set(purchaseRef, { ...withoutUndefined(purchase), createdAt: serverTimestamp() });
  const accountIds: string[] = [];
  accounts.forEach((account) => {
    const accountRef = doc(collection(firestore, tenantCollectionPath(tenantId, "accountsPayable")));
    accountIds.push(accountRef.id);
    batch.set(accountRef, {
      ...withoutUndefined(account),
      purchaseId: purchaseRef.id,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
  return { accountIds, purchaseId: purchaseRef.id };
}

/** Gera as parcelas de uma compra que ficou salva sem elas. */
export async function createAccountsForPurchase(tenantId: string, purchaseId: string, accounts: Omit<AccountPayable, "id">[]) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para gerar as parcelas.");
  const firestore = db;
  const batch = writeBatch(firestore);
  const accountIds = accounts.map((account) => {
    const accountRef = doc(collection(firestore, tenantCollectionPath(tenantId, "accountsPayable")));
    batch.set(accountRef, { ...withoutUndefined(account), purchaseId, createdAt: serverTimestamp() });
    return accountRef.id;
  });
  await batch.commit();
  return accountIds;
}

export async function updatePurchase(tenantId: string, purchaseId: string, purchase: Partial<Purchase>) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para atualizar a compra.");
  await updateDoc(doc(db, tenantCollectionPath(tenantId, "purchases"), purchaseId), { ...purchase, updatedAt: serverTimestamp() });
}

export async function listPurchases(tenantId: string): Promise<Purchase[]> {
  if (!firebaseReady || !db) return [];
  const snapshot = await getDocs(collection(db, tenantCollectionPath(tenantId, "purchases")));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data(), description: String(item.data().description || "") }) as Purchase);
}

/** Exclui a compra e as parcelas (contas a pagar) geradas por ela. */
export async function deletePurchaseWithAccounts(tenantId: string, purchaseId: string, accountIds: string[]) {
  if (!firebaseReady || !db) throw new Error("Firebase não está pronto para excluir a compra.");
  const batch = writeBatch(db);
  accountIds.forEach((accountId) => batch.delete(doc(db!, tenantCollectionPath(tenantId, "accountsPayable"), accountId)));
  batch.delete(doc(db, tenantCollectionPath(tenantId, "purchases"), purchaseId));
  await batch.commit();
}

/** O Firestore recusa campos `undefined` (ex.: compra sem categoria). */
function withoutUndefined<T extends object>(value: T) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}
