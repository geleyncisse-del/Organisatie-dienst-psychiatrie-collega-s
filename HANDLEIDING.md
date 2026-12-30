# De website in gebruik nemen

Dit doe je één keer. Je hebt een Google-account en je GitHub-account nodig. Beide onderdelen zijn gratis voor een team van deze grootte.

## 1. Firebase-project maken
1. Ga naar https://console.firebase.google.com en klik op **Project maken**.
2. Kies een naam, bijvoorbeeld `wachtrooster`. Google Analytics mag uit.

## 2. Aanmelden inschakelen
1. Open **Authentication** en klik op **Aan de slag**.
2. Kies **E-mailadres/wachtwoord**, zet de eerste schakelaar aan en sla op.

## 3. Database maken
1. Open **Firestore Database** en klik op **Database maken**.
2. Kies als locatie **europe-west1 (Belgium)**. Dit kan je later niet meer wijzigen.
3. Kies **productiemodus**.

## 4. Toegangsregels publiceren
1. Open in Firestore het tabblad **Regels**.
2. Vervang alles door de inhoud van [`firestore.rules`](firestore.rules) en klik op **Publiceren**.

## 5. De website koppelen
1. Klik in Firebase op het tandwiel, dan **Projectinstellingen**, en onder **Je apps** op het websymbool `</>`.
2. Geef een naam en registreer de app. "Firebase Hosting" heb je niet nodig.
3. Je krijgt een blok `firebaseConfig`. Neem `apiKey`, `authDomain`, `projectId` en `appId` over in [`config.js`](config.js). Deze waarden zijn geen geheim.

## 6. Jezelf beheerder maken
1. Klik in Firestore bij **Gegevens** op **Verzameling starten** en noem ze `leden`.
2. Document-ID: je e-mailadres, volledig in kleine letters.
3. Voeg twee velden toe, allebei van het type *string*: `rol` met waarde `beheerder`, en `dr` met een lege waarde.

## 7. De website online zetten
1. GitHub Pages is op een gratis account alleen beschikbaar voor openbare repositories. Maak de repository openbaar via **Settings → General → Danger Zone → Change visibility**. Iedereen kan dan de code zien, maar geen namen of roosters: die staan in de database.
2. Ga naar **Settings → Pages**, kies bij *Branch* `main` en `/ (root)`, en klik op **Save**.
3. Na enkele minuten staat het adres van de website bovenaan die pagina.

## 8. Eerste keer aanmelden
1. Open de website, kies **Account aanmaken** met het e-mailadres uit stap 6 en klik op de link in de bevestigingsmail. Komt die mail niet aan, volg dan [Geen bevestigingsmail](#geen-bevestigingsmail).
2. Ga naar **Team & instellingen**. Zet onderaan een back-up terug, of maak een nieuw team aan.
3. Koppel jezelf aan je naam: vul onder **Toegang voor collega's** je eigen e-mailadres in, kies je naam en de rol **Beheerder**.
4. Maak minstens één collega ook beheerder, zodat het rooster niet van één persoon afhangt.

## Collega's toevoegen
Voeg onder **Toegang voor collega's** hun e-mailadres toe, klik op **Kopieer uitnodiging** en stuur die tekst door.

- **Lid**: beheert eigen desiderata, wachtpatroon, afwezigheden en wissels.
- **Beheerder**: past ook het rooster, het team en de toegangslijst aan.
- **Lid zonder gekoppelde arts**: kan enkel meekijken, bijvoorbeeld het secretariaat.

Vertrekt iemand? Klik naast het adres op **Verwijderen**. De toegang stopt meteen.

## Geen bevestigingsmail
De mail komt van een algemeen Firebase-adres en wordt door sommige mailboxen tegengehouden. Zonder mail gaat het zo:

- **Een collega** ziet op het scherm een persoonlijke toegangscode en bezorgt die aan een beheerder. Die vult het e-mailadres van de collega in onder **Toegang voor collega's**, controleert de naam en de rol, plakt de code in **Toegangscode** en klikt op **Toevoegen of aanpassen**. De collega klikt daarna op **Verder**. Vul een code enkel in als je zeker weet dat ze van die collega zelf komt.
- **De eerste beheerder** doet dit zelf in Firebase: open **Firestore Database → Gegevens → leden**, klik op het document met je e-mailadres, kies **Veld toevoegen**, noem het `uid` (type *string*) en plak je code als waarde. Klik daarna op de website op **Verder**.

Wie zijn wachtwoord vergeet en ook die mail niet krijgt: verwijder het account in Firebase onder **Authentication → Gebruikers**. De collega maakt dan een nieuw account aan en bezorgt de nieuwe code.

## Op de gsm
Open de website en kies **Zet op beginscherm** (iPhone, Safari) of **Toevoegen aan startscherm** (Android, Chrome).

## Goed om te weten
- Vaste vrije dagen tellen standaard niet mee bij het automatisch verdelen, want de wachten zijn telefonisch. Elke arts kan onder **Mijn wachtpatroon** kiezen om op volledig (of ook half) vrije dagen niet ingepland te worden.
- De app stuurt geen meldingen. Een nieuw wisselverzoek zie je als cijfer bij **Wachtwissels** wanneer je de app opent.
- Download af en toe een back-up onder **Team & instellingen**.
- Het rooster bevat persoonsgegevens, en "Ziekte" is een gezondheidsgegeven. Laat dit nakijken door de functionaris voor gegevensbescherming (DPO) van het ziekenhuis voor je het met het team gebruikt.
