// Regras do Firestore no emulador local, sem tocar no banco real. Como rodar: tests/README.md
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { collection, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, setLogLevel, Timestamp, updateDoc, where } from 'firebase/firestore';
setLogLevel('silent');
// A Central entra com uma identidade ficticia: so a linha que reconhece a Orquestra.cs e trocada, o resto e o arquivo real.
const arquivo = readFileSync(process.argv[2] || new URL('../firestore.rules', import.meta.url), 'utf8');
const RULES = arquivo.replace(/function isPlatformOwner\(\) \{.*\}/, "function isPlatformOwner() { return signedIn() && request.auth.uid == 'central'; }");
if (RULES === arquivo) throw new Error('isPlatformOwner() nao encontrada nas regras');
const env = await initializeTestEnvironment({ projectId: 'demo-hub', firestore: { rules: RULES, host: '127.0.0.1', port: Number(process.env.FIRESTORE_PORT || 8080) } });
await env.clearFirestore();
let falhas = 0; let total = 0;
async function confere(nome, exp, fn) {
  total++;
  try { await (exp ? assertSucceeds : assertFails)(fn()); console.log('ok  ', nome); }
  catch { falhas++; console.log('FAIL', nome, '- esperado', exp ? 'permitir' : 'negar'); }
}
const semear = (path, dados) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), dados));
const como = (uid, verificado = false) => env.authenticatedContext(uid, { email: `${uid}@x.com`, email_verified: verificado }).firestore();
const dias = (n) => Timestamp.fromMillis(Date.now() + n * 864e5);
const creditos = (n) => ({ balance: n, bonus: 0, included: n, renewalMonth: '2026-12', status: 'Ativo', used: 0 });

// ---------- dados ficticios ----------
await semear('tenants/lojaA', { ownerId: 'donoA', contactEmail: 'contatoA@x.com', name: 'Loja A', planId: 'medio', aiCredits: creditos(15), subscriptionStatus: 'ativo' });
await semear('tenants/lojaB', { ownerId: 'donoB', contactEmail: 'contatoB@x.com', name: 'Loja B', planId: 'medio', aiCredits: creditos(15), subscriptionStatus: 'ativo' });
for (const [t, u, role] of [['lojaA', 'donoA', 'Proprietário'], ['lojaA', 'socioA', 'Proprietário'], ['lojaA', 'finA', 'Financeiro'], ['lojaA', 'consA', 'Consulta'], ['lojaA', 'contatoA', 'Consulta'], ['lojaB', 'donoB', 'Proprietário']]) {
  await semear(`tenants/${t}/users/${u}`, { role, email: `${u}@x.com`, name: u, userId: u });
  await semear(`userTenants/${u}/memberships/${t}`, { role, companyName: t });
}
await semear('tenants/lojaA/accountsPayable/p1', { v: 1 });
const equipe = (code, extra = {}) => ({ code, companyName: 'Loja A', role: 'Financeiro', tenantId: 'lojaA', status: 'Ativo', expiresAt: dias(7), ...extra });
const comercial = (code, extra = {}) => ({ code, inviteType: 'commercial', planId: 'premium', role: 'Proprietário', status: 'Ativo', subscriptionStatus: 'trial', nextBillingDate: '2027-01-10', monthlyFee: 'R$ 250,00', graceDays: 5, contactEmail: 'nova@x.com', expiresAt: dias(7), ...extra });
for (const c of ['EQ1', 'EQ2', 'EQ3']) await semear(`invites/${c}`, equipe(c));
await semear('invites/EQCONS', equipe('EQCONS', { role: 'Consulta' }));
await semear('invites/EQVELHO', equipe('EQVELHO', { expiresAt: dias(-1) }));
await semear('invites/EQUSADO', equipe('EQUSADO', { status: 'Usado', usedBy: 'outro' }));
await semear('invites/EQB', equipe('EQB', { tenantId: 'lojaB', companyName: 'Loja B' }));
await semear('invites/COM1', comercial('COM1'));
await semear('invites/COM2', comercial('COM2', { tenantId: null }));
await semear('invites/COMSIMPLES', { code: 'COMSIMPLES', inviteType: 'commercial', planId: 'inicial', role: 'Proprietário', status: 'Ativo', subscriptionStatus: 'trial', nextBillingDate: '', monthlyFee: '', expiresAt: dias(7) });
await semear('invites/COMVELHO', comercial('COMVELHO', { expiresAt: dias(-1) }));

// ---------- entrar com convite de equipe, como o sistema grava ----------
const membro = (uid, inviteCode, role, extra = {}) => ({ consent: { acceptedAt: serverTimestamp() }, createdAt: serverTimestamp(), email: `${uid}@x.com`, inviteCode, name: uid, role, userId: uid, userType: 'admin', ...extra });
const vinculo = (inviteCode, role) => ({ companyName: 'Loja A', createdAt: serverTimestamp(), inviteCode, role });
await confere('le o proprio convite pelo codigo', true, () => getDoc(doc(como('n1'), 'invites/EQ1')));
await confere('entra na empresa do convite', true, () => setDoc(doc(como('n1'), 'tenants/lojaA/users/n1'), membro('n1', 'EQ1', 'Financeiro')));
await confere('cria o vinculo', true, () => setDoc(doc(como('n1'), 'userTenants/n1/memberships/lojaA'), vinculo('EQ1', 'Financeiro')));
await confere('marca o convite como usado', true, () => updateDoc(doc(como('n1'), 'invites/EQ1'), { status: 'Usado', usedAt: serverTimestamp(), usedBy: 'n1' }));
await confere('le as contas da empresa', true, () => getDoc(doc(como('n1'), 'tenants/lojaA/accountsPayable/p1')));
await confere('entra pelo Google (merge)', true, () => setDoc(doc(como('n2'), 'tenants/lojaA/users/n2'), { email: 'n2@x.com', inviteCode: 'EQCONS', name: 'n2', role: 'Consulta', updatedAt: serverTimestamp(), userId: 'n2', userType: 'admin' }, { merge: true }));
await confere('dono de outra empresa entra com convite', true, () => setDoc(doc(como('donoB'), 'tenants/lojaA/users/donoB'), membro('donoB', 'EQ2', 'Financeiro')));

// ---------- convite nao serve para outra coisa ----------
const nega = (nome, uid, path, dados) => confere(nome, false, () => setDoc(doc(como(uid), path), dados));
await nega('perfil diferente do convite', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'EQ3', 'Proprietário'));
await nega('convite de outra empresa', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'EQB', 'Financeiro'));
await nega('convite comercial em empresa existente', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'COM1', 'Proprietário'));
await nega('convite comercial sem empresa em empresa existente', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'COM2', 'Proprietário'));
await nega('convite vencido', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'EQVELHO', 'Financeiro'));
await nega('convite usado', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'EQUSADO', 'Financeiro'));
await nega('convite inexistente', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'NADA', 'Financeiro'));
await nega('sem convite', 'm1', 'tenants/lojaA/users/m1', { role: 'Financeiro', email: 'm1@x.com' });
await nega('e-mail de outra pessoa', 'm1', 'tenants/lojaA/users/m1', membro('m1', 'EQ3', 'Financeiro', { email: 'contatoA@x.com' }));
await nega('cadastro de outra pessoa', 'm1', 'tenants/lojaA/users/m2', membro('m2', 'EQ3', 'Financeiro'));
await nega('vinculo sem acesso na empresa', 'm1', 'userTenants/m1/memberships/lojaA', vinculo('EQ3', 'Financeiro'));
await nega('vinculo com perfil maior', 'n2', 'userTenants/n2/memberships/lojaA', vinculo('EQCONS', 'Proprietário'));
await confere('membro nao aumenta o proprio perfil', false, () => updateDoc(doc(como('n1'), 'tenants/lojaA/users/n1'), { role: 'Proprietário' }));
await confere('sem login nao le o convite', false, () => getDoc(doc(env.unauthenticatedContext().firestore(), 'invites/EQ3')));

// ---------- lista de convites ----------
const convites = (db, ...f) => getDocs(query(collection(db, 'invites'), ...f));
const daLojaA = where('tenantId', '==', 'lojaA'); const ativos = where('status', '==', 'Ativo');
await confere('estranho nao lista convites ativos', false, () => convites(como('m1'), ativos));
await confere('estranho nao lista convites sem empresa', false, () => convites(como('m1'), where('tenantId', '==', null)));
await confere('dono nao lista convites de outra empresa', false, () => convites(como('donoB'), daLojaA));
await confere('dono nao lista convites ativos de outra empresa', false, () => convites(como('donoB'), daLojaA, ativos));
await confere('financeiro nao lista convites', false, () => convites(como('finA'), daLojaA));
await confere('dono lista os da propria empresa', true, () => convites(como('donoA'), daLojaA));
await confere('dono lista os ativos da propria empresa', true, () => convites(como('donoA'), daLojaA, ativos));
await confere('socio lista os da propria empresa', true, () => convites(como('socioA'), daLojaA));
await confere('responsavel principal lista os da propria empresa', true, () => convites(como('contatoA', true), daLojaA));
await confere('codigo inexistente responde vazio', true, () => getDoc(doc(como('m1'), 'invites/NADA')));
await confere('convite vencido nao abre pelo codigo', false, () => getDoc(doc(como('m1'), 'invites/EQVELHO')));

// ---------- criar e cancelar convite ----------
const novo = (code, extra) => ({ ...equipe(code, extra), createdAt: serverTimestamp() });
await confere('dono cria convite', true, () => setDoc(doc(como('donoA'), 'invites/NOVO1'), novo('NOVO1')));
await confere('socio cria convite de Proprietario', true, () => setDoc(doc(como('socioA'), 'invites/NOVO2'), novo('NOVO2', { role: 'Proprietário' })));
await confere('dono cancela convite', true, () => updateDoc(doc(como('donoA'), 'invites/NOVO1'), { status: 'Cancelado', updatedAt: serverTimestamp() }));
await nega('financeiro nao cria convite', 'finA', 'invites/X1', novo('X1'));
await nega('dono nao cria convite para outra empresa', 'donoB', 'invites/X1', novo('X1'));
await nega('dono nao cria convite comercial', 'donoA', 'invites/X1', novo('X1', { inviteType: 'commercial' }));
await nega('dono nao cria convite com plano', 'donoA', 'invites/X1', novo('X1', { planId: 'premium' }));
await nega('dono nao cria convite sem empresa', 'donoA', 'invites/X1', novo('X1', { tenantId: null }));
await nega('dono nao cria convite de um ano', 'donoA', 'invites/X1', novo('X1', { expiresAt: dias(365) }));
await confere('dono nao muda convite para comercial', false, () => updateDoc(doc(como('donoA'), 'invites/EQ3'), { inviteType: 'commercial' }));
await confere('dono nao reativa convite usado', false, () => updateDoc(doc(como('donoA'), 'invites/EQUSADO'), { status: 'Ativo' }));
await confere('quem usa nao muda o perfil do convite', false, () => updateDoc(doc(como('m1'), 'invites/EQ3'), { status: 'Usado', usedBy: 'm1', role: 'Proprietário' }));
await confere('quem usa nao marca em nome de outro', false, () => updateDoc(doc(como('m1'), 'invites/EQ3'), { status: 'Usado', usedBy: 'outro' }));

// ---------- criar empresa ----------
const empresa = (uid, inviteCode, extra = {}) => ({ address: '', addressComplement: '', addressNumber: '', aiCredits: creditos(100), billingDay: '', cep: '', city: '', commercialNotes: '', contactEmail: 'nova@x.com', contactName: '', contactPhone: '', createdAt: serverTimestamp(), document: '', documentType: '', firstBillingDate: '2027-01-10', graceDays: 5, inviteCode, legalName: '', mapUrl: '', monthlyFee: 'R$ 250,00', name: 'Nova', neighborhood: '', nextBillingDate: '2027-01-10', ownerId: uid, paymentMethod: 'PIX', planId: 'premium', receiptRequiredOnPayment: false, startDate: '', state: '', status: 'Ativo', subscriptionStatus: 'trial', tradeName: '', ...extra });
const padrao = (uid, extra = {}) => ({ aiCredits: creditos(15), createdAt: serverTimestamp(), name: 'Outra', ownerId: uid, planId: 'medio', receiptRequiredOnPayment: false, status: 'Ativo', subscriptionStatus: 'ativo', ...extra });
await confere('convite comercial abre empresa', true, () => setDoc(doc(como('c1'), 'tenants/novaC1'), empresa('c1', 'COM1')));
await confere('dono da empresa nova grava o acesso', true, () => setDoc(doc(como('c1'), 'tenants/novaC1/users/c1'), membro('c1', 'COM1', 'Proprietário')));
await confere('dono da empresa nova grava o vinculo', true, () => setDoc(doc(como('c1'), 'userTenants/c1/memberships/novaC1'), vinculo('COM1', 'Proprietário')));
await confere('convite comercial marcado como usado', true, () => updateDoc(doc(como('c1'), 'invites/COM1'), { status: 'Usado', usedAt: serverTimestamp(), usedBy: 'c1' }));
await confere('convite comercial sem empresa abre empresa (merge)', true, () => setDoc(doc(como('c2'), 'tenants/novaC2'), empresa('c2', 'COM2'), { merge: true }));
await confere('convite comercial so com o plano', true, () => setDoc(doc(como('c3'), 'tenants/novaC3'), empresa('c3', 'COMSIMPLES', { planId: 'inicial', aiCredits: creditos(0), monthlyFee: 'R$ 75,00', firstBillingDate: '', nextBillingDate: '', contactEmail: '' })));
await confere('quem ja usa abre outra empresa no plano padrao', true, () => setDoc(doc(como('donoA'), 'tenants/novaA2'), padrao('donoA')));
await nega('empresa com creditos a mais', 'c4', 'tenants/x1', padrao('c4', { aiCredits: creditos(99999) }));
await nega('empresa com bonus de creditos', 'c4', 'tenants/x1', padrao('c4', { aiCredits: { ...creditos(15), bonus: 500 } }));
await nega('empresa com plano premium sem convite', 'c4', 'tenants/x1', padrao('c4', { planId: 'premium', aiCredits: creditos(100) }));
await nega('empresa com campo de cobranca', 'c4', 'tenants/x1', padrao('c4', { billingStatus: 'paid' }));
await nega('empresa em nome de outro', 'c4', 'tenants/x1', padrao('donoA'));
await nega('convite de equipe nao abre empresa', 'c4', 'tenants/x1', empresa('c4', 'EQ3'));
await nega('convite comercial usado nao abre empresa', 'c4', 'tenants/x1', empresa('c4', 'COM1'));
await nega('convite comercial vencido nao abre empresa', 'c4', 'tenants/x1', empresa('c4', 'COMVELHO'));
await nega('plano diferente do convite', 'c4', 'tenants/x1', empresa('c4', 'COMSIMPLES', { firstBillingDate: '', nextBillingDate: '', contactEmail: '' }));
await nega('mensalidade diferente do convite', 'c4', 'tenants/x1', empresa('c4', 'COM2', { monthlyFee: 'R$ 1,00' }));
await nega('vencimento diferente do convite', 'c4', 'tenants/x1', empresa('c4', 'COM2', { nextBillingDate: '2099-01-01' }));
await nega('situacao diferente do convite', 'c4', 'tenants/x1', empresa('c4', 'COM2', { subscriptionStatus: 'ativo' }));
await nega('tolerancia maior que a do convite', 'c4', 'tenants/x1', empresa('c4', 'COM2', { graceDays: 60 }));

// ---------- alterar empresa ----------
const muda = (nome, exp, uid, dados) => confere(nome, exp, () => updateDoc(doc(como(uid), 'tenants/lojaA'), dados));
await muda('dono muda o nome', true, 'donoA', { name: 'Loja A2', updatedAt: serverTimestamp() });
await muda('dono muda a exigencia de comprovante', true, 'donoA', { receiptRequiredOnPayment: true, updatedAt: serverTimestamp() });
await muda('membro registra o ultimo acesso', true, 'consA', { lastAccessAt: serverTimestamp(), lastSeenAt: serverTimestamp() });
for (const [k, v] of [['planId', 'premium'], ['subscriptionStatus', 'trial'], ['nextBillingDate', '2099-01-01'], ['monthlyFee', 'R$ 0,00'], ['billingStatus', 'paid'], ['graceDays', 60], ['ownerId', 'socioA'], ['contactEmail', 'socioA@x.com'], ['aiCredits', creditos(999)]]) {
  await muda(`dono nao muda ${k}`, false, 'socioA', { [k]: v });
}
await muda('financeiro nao muda o nome', false, 'finA', { name: 'X' });
await confere('dono troca o perfil de um membro', true, () => updateDoc(doc(como('donoA'), 'tenants/lojaA/users/consA'), { role: 'Financeiro', updatedAt: serverTimestamp() }));
await confere('membro atualiza o proprio nome', true, () => updateDoc(doc(como('finA'), 'tenants/lojaA/users/finA'), { name: 'Novo', photoUrl: '', updatedAt: serverTimestamp() }));
await confere('dono atualiza o vinculo', true, () => updateDoc(doc(como('donoA'), 'userTenants/donoA/memberships/lojaA'), { companyName: 'Loja A2', updatedAt: serverTimestamp() }));

// ---------- Central da Orquestra.cs ----------
await confere('Central lista empresas', true, () => getDocs(query(collection(como('central'), 'tenants'), orderBy('name'))));
await confere('Central lista convites de uma empresa', true, () => convites(como('central'), daLojaA, ativos));
await confere('Central cria convite comercial', true, () => setDoc(doc(como('central'), 'invites/CENTRAL1'), { ...comercial('CENTRAL1'), createdAt: serverTimestamp() }));
await muda('Central muda plano e vencimento', true, 'central', { planId: 'premium', nextBillingDate: '2027-02-10', monthlyFee: 'R$ 299,00', subscriptionStatus: 'ativo', updatedAt: serverTimestamp() });
await muda('Central nao muda creditos pelo navegador', false, 'central', { aiCredits: creditos(999) });

// ---------- dados da empresa continuam iguais ----------
for (const c of ['stores', 'suppliers', 'purchases', 'accountsPayable', 'accountsReceivable', 'fixedExpenses', 'financialCategories']) {
  const p = `tenants/lojaA/${c}/novo`;
  await confere(`financeiro grava ${c}`, true, () => setDoc(doc(como('finA'), p), { v: 1 }));
  await confere(`consulta le ${c}`, true, () => getDoc(doc(como('contatoA'), p)));
  await confere(`consulta nao grava ${c}`, false, () => setDoc(doc(como('contatoA'), p), { v: 2 }));
  await confere(`outra empresa nao le ${c}`, false, () => getDoc(doc(como('c1'), p)));
}
console.log(`casos: ${total} falhas: ${falhas}`);
await env.cleanup();
process.exit(falhas ? 1 : 0);
