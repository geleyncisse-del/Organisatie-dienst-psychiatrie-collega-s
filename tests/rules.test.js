// Toegangsregels testen tegen de Firestore-emulator: npm test
import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds as ja, assertFails as nee } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';

let env;
const als = (mail, ok = true, uid = mail.replace(/\W/g, '')) => env.authenticatedContext(uid, { email: mail, email_verified: ok }).firestore();
const wissel = { from: 'd1', to: 'd2', date: '2027-01-04', dateEnd: '2027-01-05', toDate: '', toDateEnd: '', note: '', status: 'open', ts: 1, dd: { '2027-01': ['04', '05'] } };
const abs = (dr, x) => ({ dr, type: 'verlof', from: '2027-01-01', to: '2027-01-02', note: '', ts: 1, ...x });

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-wachtrooster', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore(), z = (p, d) => setDoc(doc(f, p), d);
    await z('leden/baas@x.be', { rol: 'beheerder', dr: 'd9' });
    await z('leden/een@x.be', { rol: 'lid', dr: 'd1' });
    await z('leden/twee@x.be', { rol: 'lid', dr: 'd2' });
    await z('leden/drie@x.be', { rol: 'lid', dr: 'd3' });
    await z('leden/kijker@x.be', { rol: 'lid', dr: '' });
    await z('cfg/main', { doctors: [] });
    await z('months/2027-01', { d: { '04': 'd1', '05': 'd1', '06': 'd3' } });
    await z('swaps/w1', wissel);
    await z('swaps/open', { ...wissel, to: '' });
    await z('abs/a1', abs('d1'));
  });
});
after(() => env.cleanup());

test('buitenstaanders zien niets', async () => {
  for (const f of [env.unauthenticatedContext().firestore(), als('vreemd@x.be'), als('een@x.be', false)])
    for (const p of ['cfg/main', 'months/2027-01', 'abs/a1', 'swaps/w1', 'leden/een@x.be']) await nee(getDoc(doc(f, p)));
  await nee(setDoc(doc(als('vreemd@x.be'), 'leden/vreemd@x.be'), { rol: 'beheerder', dr: '' }));
});
test('zonder bevestigde mail enkel met de juiste toegangscode', async () => {
  const baas = als('baas@x.be');
  await ja(setDoc(doc(baas, 'leden/een@x.be'), { rol: 'lid', dr: 'd1', uid: 'code-een' }));
  const f = als('een@x.be', false, 'code-een');
  await ja(getDoc(doc(f, 'leden/een@x.be')));
  await ja(getDocs(collection(f, 'months')));
  await ja(setDoc(doc(f, 'des/d1'), { dates: [] }));
  await nee(updateDoc(doc(f, 'leden/een@x.be'), { rol: 'beheerder' }));
  // iemand anders die een account maakt met hetzelfde of een ander adres
  const g = als('een@x.be', false, 'andere-code');
  await nee(getDoc(doc(g, 'leden/een@x.be')));
  await nee(getDocs(collection(g, 'months')));
  await nee(getDocs(collection(als('twee@x.be', false, 'x'), 'months')));
  await nee(getDocs(collection(als('vreemd@x.be', false, 'code-een'), 'months')));
  await ja(getDoc(doc(als('vreemd@x.be', false), 'leden/vreemd@x.be'))); // bestaat niet: app kan dat melden
  await nee(getDoc(doc(als('vreemd@x.be', false), 'leden/een@x.be')));
  await ja(getDoc(doc(f, 'regels/v3')));
  await nee(setDoc(doc(f, 'regels/v3'), {}));
  await ja(setDoc(doc(baas, 'leden/een@x.be'), { rol: 'lid', dr: 'd1', uid: ' code-een ' }));
  await ja(getDocs(collection(f, 'months')));
});
test('leden lezen het rooster maar niet de ledenlijst', async () => {
  const f = als('Een@x.be');
  for (const c of ['cfg', 'months', 'abs', 'swaps', 'des', 'pref']) await ja(getDocs(collection(f, c)));
  await ja(getDoc(doc(f, 'leden/een@x.be')));
  await nee(getDocs(collection(f, 'leden')));
  await nee(getDoc(doc(f, 'leden/twee@x.be')));
});
test('leden beheren enkel eigen gegevens', async () => {
  const f = als('een@x.be');
  await ja(setDoc(doc(f, 'des/d1'), { dates: [] }));
  await nee(setDoc(doc(f, 'des/d2'), { dates: [] }));
  await nee(setDoc(doc(f, 'pref/d2'), { allow: [] }));
  await ja(setDoc(doc(f, 'abs/n'), abs('d1')));
  await nee(setDoc(doc(f, 'abs/n2'), abs('d2')));
  await nee(setDoc(doc(f, 'abs/n3'), abs('d1', { type: 'x' })));
  await nee(setDoc(doc(f, 'abs/a1'), abs('d2')));
  await nee(deleteDoc(doc(als('twee@x.be'), 'abs/a1')));
  await ja(deleteDoc(doc(f, 'abs/a1')));
  await nee(setDoc(doc(f, 'cfg/main'), {}));
  await nee(updateDoc(doc(f, 'leden/een@x.be'), { rol: 'beheerder' }));
  const k = als('kijker@x.be');
  await ja(getDoc(doc(k, 'months/2027-01')));
  await nee(setDoc(doc(k, 'abs/k'), abs('')));
  await nee(setDoc(doc(k, 'swaps/k'), { ...wissel, from: '' }));
});
test('beheerder mag alles, maar sluit zichzelf niet buiten', async () => {
  const f = als('baas@x.be');
  await ja(setDoc(doc(f, 'cfg/main'), { doctors: [] }));
  await ja(setDoc(doc(f, 'months/2027-02'), { d: {} }));
  await ja(setDoc(doc(f, 'des/d2'), { dates: [] }));
  await ja(setDoc(doc(f, 'leden/nieuw@x.be'), { rol: 'lid', dr: '' }));
  await nee(setDoc(doc(f, 'leden/Hoofd@x.be'), { rol: 'lid', dr: '' }));
  await nee(deleteDoc(doc(f, 'leden/baas@x.be')));
  await nee(setDoc(doc(f, 'leden/baas@x.be'), { rol: 'lid', dr: 'd9' }));
});

const aanvaard = (f, id, wie, d) => {
  const b = writeBatch(f);
  b.set(doc(f, 'months/2027-01'), { d, w: id }, { merge: true });
  b.update(doc(f, 'swaps/' + id), { status: 'aanvaard', taker: wie });
  return b.commit();
};
test('rooster wijzigen kan enkel via een aanvaarde wissel', async () => {
  const f = als('twee@x.be');
  await nee(updateDoc(doc(f, 'months/2027-01'), { 'd.04': 'd3' }));
  await nee(setDoc(doc(f, 'months/2027-01'), { d: { '04': 'd2' }, w: 'w1' }, { merge: true }));
  await nee(aanvaard(als('drie@x.be'), 'w1', 'd3', { '04': 'd3', '05': 'd3' }));
  await nee(aanvaard(als('een@x.be'), 'w1', 'd1', { '04': 'd1' }));
  await nee(aanvaard(f, 'w1', 'd2', { '04': 'd2', '05': 'd2', '06': 'd2' }));
  await ja(aanvaard(f, 'w1', 'd2', { '04': 'd2', '05': 'd2' }));
  await nee(aanvaard(f, 'w1', 'd2', { '04': 'd1' }));
  await ja(aanvaard(als('drie@x.be'), 'open', 'd3', { '04': 'd3', '05': 'd3' }));
});
test('wisselverzoeken', async () => {
  const f = als('een@x.be');
  await ja(setDoc(doc(f, 'swaps/n'), wissel));
  await nee(setDoc(doc(f, 'swaps/n2'), { ...wissel, from: 'd2' }));
  await nee(setDoc(doc(f, 'swaps/n3'), { ...wissel, status: 'aanvaard' }));
  await nee(updateDoc(doc(f, 'swaps/w1'), { date: '2027-01-06' }));
  await nee(updateDoc(doc(als('drie@x.be'), 'swaps/w1'), { status: 'geweigerd' }));
  await ja(updateDoc(doc(als('twee@x.be'), 'swaps/w1'), { status: 'geweigerd' }));
  await ja(updateDoc(doc(f, 'swaps/n'), { status: 'ingetrokken' }));
});
