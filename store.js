// Koppeling met Firebase: aanmelden (Authentication) en gedeelde gegevens (Firestore).
import * as F from './vendor/firebase.js';

export const COLLS = ['cfg', 'pref', 'months', 'abs', 'des', 'swaps'];

// Afwezigheden en wissels ouder dan dit worden niet meer ingeladen (wel in de back-up).
const DAGEN_TERUG = 400;

export function connect(conf) {
  const app = F.initializeApp(conf);
  const auth = F.initializeAuth(app, {
    persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence, F.browserSessionPersistence],
  });
  auth.languageCode = 'nl';
  const fs = F.initializeFirestore(app, {});
  if (conf.emulator) {
    F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    F.connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  }
  const ref = p => F.doc(fs, p);
  const grens = new Date(Date.now() - DAGEN_TERUG * 864e5);
  const bron = c => {
    const col = F.collection(fs, c);
    if (c === 'abs') return F.query(col, F.where('to', '>=', grens.toISOString().slice(0, 10)));
    if (c === 'swaps') return F.query(col, F.where('ts', '>=', grens.getTime()));
    return col;
  };
  const rows = s => s.docs.map(d => ({ ...d.data(), id: d.id }));

  return {
    /* ---- aanmelden ---- */
    onUser: cb => F.onAuthStateChanged(auth, cb),
    async login(mail, pw, blijf) {
      await F.setPersistence(auth, blijf ? F.indexedDBLocalPersistence : F.browserSessionPersistence);
      await F.signInWithEmailAndPassword(auth, mail, pw);
    },
    async signup(mail, pw, blijf) {
      await F.setPersistence(auth, blijf ? F.indexedDBLocalPersistence : F.browserSessionPersistence);
      const { user } = await F.createUserWithEmailAndPassword(auth, mail, pw);
      await F.sendEmailVerification(user);
    },
    verifyMail: () => F.sendEmailVerification(auth.currentUser),
    resetMail: mail => F.sendPasswordResetEmail(auth, mail),
    logout: () => F.signOut(auth),
    // Kijkt of het e-mailadres intussen bevestigd is en ververst dan het toegangsbewijs.
    async refresh() {
      const u = auth.currentUser;
      if (!u) return false;
      await u.reload();
      if (auth.currentUser.emailVerified) await auth.currentUser.getIdToken(true);
      return auth.currentUser.emailVerified;
    },

    // Mag deze gebruiker binnen? Ook zonder bevestigde mail, als een beheerder de code invulde.
    // Geeft 'ok', of de reden: 'onbekend' (adres niet in de lijst), 'regels' (oude regels), 'code'.
    async status(mail) {
      if (await this.refresh()) return 'ok';
      const mag = async p => {
        try { return (await F.getDocFromServer(ref(p))).exists() ? 'ja' : 'leeg'; }
        catch (e) { if (e?.code === 'permission-denied') return 'nee'; throw e; }
      };
      if (await mag('regels/v3') === 'nee') return 'regels';
      return { ja: 'ok', leeg: 'onbekend', nee: 'code' }[await mag('leden/' + mail)];
    },

    /* ---- lezen ---- */
    onLid: (mail, cb, err) => F.onSnapshot(ref('leden/' + mail), { includeMetadataChanges: true }, s => {
      if (!s.exists() && s.metadata.fromCache) return; // offline: nog geen antwoord
      cb(s.exists() ? s.data() : null);
    }, err),
    onLeden: (cb, err) => F.onSnapshot(F.collection(fs, 'leden'), s => cb(rows(s)), err),
    // cb(rijen, zeker): "zeker" is pas waar als de server geantwoord heeft.
    onColl: (c, cb, err) => F.onSnapshot(bron(c), { includeMetadataChanges: true },
      s => cb(rows(s), !s.metadata.fromCache), err),

    /* ---- schrijven ---- */
    put: (p, data) => F.setDoc(ref(p), data),
    del: p => F.deleteDoc(ref(p)),
    // Schrijft alleen de gewijzigde dagen, zodat twee mensen tegelijk in dezelfde maand kunnen werken.
    month(m, oud, nieuw) {
      const d = {};
      for (const k of new Set([...Object.keys(oud), ...Object.keys(nieuw)]))
        if (oud[k] !== nieuw[k]) d[k] = nieuw[k] ?? F.deleteField();
      return Object.keys(d).length ? F.setDoc(ref('months/' + m), { d }, { merge: true }) : Promise.resolve();
    },
    // Wissel aanvaarden: rooster en verzoek in één ondeelbare bewerking. Geeft false als het verzoek vervallen is.
    accept(id, taker) {
      return F.runTransaction(fs, async t => {
        const sw = await t.get(ref('swaps/' + id));
        const w = sw.data();
        if (!w || w.status !== 'open') return false;
        const maanden = Object.keys(w.dd || {});
        const snaps = {};
        for (const m of maanden) snaps[m] = (await t.get(ref('months/' + m))).data()?.d || {};
        const einde = w.dateEnd || w.date;
        const nieuw = {};
        for (const m of maanden) for (const k of w.dd[m]) {
          const s = m + '-' + k, geeft = s >= w.date && s <= einde;
          if (snaps[m][k] !== (geeft ? w.from : taker)) {
            t.update(ref('swaps/' + id), { status: 'verlopen' });
            return false;
          }
          (nieuw[m] ??= {})[k] = geeft ? taker : w.from;
        }
        for (const m of maanden) t.set(ref('months/' + m), { d: nieuw[m], w: id }, { merge: true });
        t.update(ref('swaps/' + id), { status: 'aanvaard', taker });
        return true;
      });
    },

    /* ---- back-up ---- */
    async exportAll() {
      const o = {};
      await Promise.all(COLLS.map(async c => {
        for (const d of (await F.getDocs(F.collection(fs, c))).docs) o[c + '/' + d.id] = d.data();
      }));
      return o;
    },
    async importAll(o) {
      const es = Object.entries(o);
      for (let i = 0; i < es.length; i += 400) {
        const b = F.writeBatch(fs);
        for (const [p, v] of es.slice(i, i + 400)) b.set(ref(p), v);
        await b.commit();
      }
    },
  };
}
