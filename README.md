# Wachtrooster psychiatrie

Website om de wachten, aanwezigheden, verlof en congressen van een dienst bij te houden. Collega's melden zich aan met hun eigen e-mailadres en zien allemaal hetzelfde rooster.

**De website in gebruik nemen: zie [HANDLEIDING.md](HANDLEIDING.md).**

## Functies
- Maandrooster met wachtarts per dag, weekends en Belgische feestdagen
- Aanwezigheden per halve dag, verlof, congres, opleiding en ziekte
- Desiderata en een wachtpatroon per arts
- Automatische, eerlijke verdeling van week- en weekenddagen
- Wachtwissels aanvragen, aanvaarden en weigeren
- Login per collega, met de rollen lid en beheerder
- Back-up downloaden en terugzetten

## Technisch
Statische website zonder server. Aanmelden en opslag gebeuren met Firebase (Authentication en Firestore).

| Bestand | Inhoud |
| --- | --- |
| `index.html`, `style.css`, `app.js` | De app |
| `store.js` | Koppeling met Firebase |
| `config.js` | Gegevens van het Firebase-project (geen geheim) |
| `firestore.rules` | Wie wat mag lezen en wijzigen; publiceren in de Firebase-console |
| `vendor/firebase.js` | Firebase-bibliotheek, gebundeld met `npm run build` |
| `tests/` | Test van de toegangsregels: `npm install && npm test` (Java 25 nodig) |

Zet nooit namen, e-mailadressen of back-ups in deze repository. Die horen enkel in de database.
