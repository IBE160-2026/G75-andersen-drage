# G75 — Gruppe Jæren

Gruppeprosjekt i **IBE160 Programmering med KI** ved Høgskolen i Molde, høsten 2026 (15 studiepoeng).

Repoet inneholder gruppens applikasjon (Torsas læringsassistent) og dokumentasjon av utvikling, testing og kvalitetssikring med KI.

## Hva appen gjør, og for hvem

Torsas læringsassistent er for studenter som har egne notater og lite tid før eksamen. Du laster opp et notat (`.txt`, `.md`, `.docx` eller PDF med tekst) eller limer inn tekst. Appen finner nøkkelbegrepene og lager et kort sammendrag, flashcards og en quiz med poengsum. Neste runde starter med det du ikke kunne. Hvert sammendragspunkt, kort og quizspørsmål viser sitatet fra ditt eget notat det bygger på, og koden sjekker at sitatet faktisk står i avsnittet det viser til. Du trenger ingen konto: alt lagres i nettleseren. Appen dekker med vilje bare det mest sentrale i notatet, og den er et supplement til lesingen, ikke en erstatning.

Appen er ikke laget for den som vil dekke hele pensum, for lærere som lager innhold til en klasse, eller for repetisjon med intervaller over lang tid.

![Notatoversikt i demomodus for eksempelnotatet «Smidig utvikling og Scrum»: kildepanelet til venstre med det markerte sitatet i P5, studiepanelet til høyre med «Klar for eksamen 0 %», «Start runde», «Eksamen om en time» og sammendraget med kilder.](.docs/screenshots/notatoversikt.png)

*Notatoversikt i demomodus, etter et hopp til kilden P5.* Skjermbildet lages på nytt med kommandoen under «Kommandoer».

## Medlemmer

- Tor Lysebo Andersen

Prosjektet gjennomføres solo. Lasse S. Drage trakk seg fra emnet før prosjektbeskrivelsen ble levert (september 2026).

## Forutsetninger

- Docker Desktop med Docker Compose v5.5 eller nyere. Ingenting annet trengs (Git er valgfritt, se «Kom i gang»).
- En OpenRouter-nøkkel er **valgfri**. Appen starter og testene kjører uten nøkkel.

## Kom i gang

Slik prøver du hele løkka i demomodus, uten nøkkel. Første gang tar det omtrent et kvarter, mest fordi imagene må bygges: på en ren maskin tok det 13 minutter fra nedlasting til resultatet av den første runden.

1. Hent koden og åpne en terminal (PowerShell på Windows, Terminal på macOS) i prosjektmappen, altså mappen med `compose.yaml`.
   - Med Git: åpne en terminal, kjør `git clone https://github.com/IBE160-2026/G75-andersen-drage.git` og deretter `cd G75-andersen-drage`.
   - Uten Git: på GitHub velger du **Code › Download ZIP** og pakker ut filen. Åpne mappen `G75-andersen-drage-main` som inneholder `compose.yaml`; utpakkingen kan legge en ytre mappe med samme navn rundt den. På Windows 11: høyreklikk inne i mappen og velg **«Åpne i Terminal»** (engelsk: «Open in Terminal»). Ellers: åpne en terminal, skriv `cd` og et mellomrom, dra mappen inn i vinduet og trykk Enter.
2. Start Docker Desktop og kjør `docker compose up` i terminalen fra steg 1. Terminalen må stå åpen så lenge appen kjører. Første gang bygges imagene, og det tar et par minutter. Appen er klar når en linje fra `web-1` i loggen viser `✓ Ready`. Port 3000 må være ledig.
3. Åpne <http://localhost:3000>. Samtykkedialogen vises: trykk **«Nei takk, vis demo»**.
4. Under *Velg et eksempelnotat* velger du for eksempel **«Smidig utvikling og Scrum»**. Kort og quiz lages fra et innspilt svar på noen sekunder, og *Notatoversikt* åpnes.
5. Trykk **«Start runde»**. For hvert kort: **«Snu kortet»**, deretter **«Kunne det»** eller **«Kunne det ikke»**. I quizen velger du et svar og trykker **«Neste spørsmål»**, og etter siste spørsmål **«Se resultatet»**.
6. *Resultat* viser «x av y riktige» med kilde for hvert spørsmål. **«Ny runde»** starter neste runde med begrepene du bommet på først.

Stopp med Ctrl+C og `docker compose down`. Testene kjøres med `docker compose run --rm test` (se under).

## Kommandoer

| Hva | Kommando |
| --- | --- |
| Start appen | `docker compose up` (åpne <http://localhost:3000>) |
| Kjør alle tester | `docker compose run --rm test` |
| Utviklingsmodus (hot reload) | `docker compose --profile dev up proxy-dev web-dev` (web på <http://localhost:3001>, Proxy på <http://127.0.0.1:8000>) |
| Stopp | `docker compose down` |
| Generer kontrakttyper | Se «Kontrakt» under |

`docker compose run --rm test` kjører Vitest (`web/`), pytest (`proxy/`) og Playwright (`e2e/`) mot egne testtjenester, `web-test` og `proxy-test`, og avslutter med feilkode hvis en suite feiler. Testtjenestene står på et internt nettverk uten vei ut, `proxy-test` får aldri nøkkel (`.env` leses ikke), og grensen er hevet til 1000 per minutt så e2e aldri treffer den. Bygg på nytt etter kodeendringer: `docker compose --profile test build` eller `docker compose run --rm --build test`.

**Skjermbildet** i denne README-en lages av et Playwright-skript (`e2e/screenshots/readme.shot.ts`) mot testtjenestene uten nøkkel: demomodus, eksempelnotatet «Smidig utvikling og Scrum» og et hopp til kilden, i 1280 × 800 og lyst tema. Skriptet er ingen test; `docker compose run --rm test` kjører det ikke. Tjenesten `screenshot` i `compose.yaml` bygger test-imaget, kjører skriptet og skriver `.docs/screenshots/notatoversikt.png`:

```sh
docker compose run --rm --build screenshot
```

Monteringen står i `compose.yaml`, ikke på kommandolinja, så kommandoen virker likt i alle skall (Git Bash, PowerShell, cmd, macOS og Linux).

## Konfigurasjon

Kopier `.env.example` til `.env` (filen er git-ignorert) og fyll inn det du trenger. Bare Proxy-tjenesten leser `.env`; nettleseren får ingen hemmeligheter.

| Variabel | Standard |
| --- | --- |
| `OPENROUTER_API_KEY` | ingen (uten nøkkel: `keyConfigured: false`) |
| `OPENROUTER_MODEL` | `anthropic/claude-haiku-5.5` |
| `GENERATION_TIMEOUT_S` | `40` |
| `SIMPLER_TIMEOUT_S` | `15` |
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` |
| `RATE_LIMIT_PER_MIN` | `10` |

`ALLOWED_ORIGINS` og `RATE_LIMIT_PER_MIN` leses ved hver forespørsel (se «Vern» under Proxy-en). Oppføringene i `ALLOWED_ORIGINS` normaliseres (små bokstaver, uten `/` til slutt); `Origin`-headeren i forespørselen må deretter være helt lik en av dem. En ugyldig `RATE_LIMIT_PER_MIN` (ikke et heltall, eller under 1) gir `10`.

Opprett nøkkelen med en kredittgrense i OpenRouter.

Proxy-en leser `.env` bare når containeren lages. Endrer du `OPENROUTER_API_KEY` eller `OPENROUTER_MODEL`, må den lages på nytt med `docker compose up -d --force-recreate proxy` (i utviklingsmodus: `docker compose --profile dev up -d --force-recreate proxy-dev`). `docker compose restart` er ikke nok, fordi den gjenbruker det gamle miljøet. Har du også endret kode, legger du til `--build`.

## Mappeoversikt

```text
compose.yaml        web, proxy; profilene dev og test
.env.example        alle Proxy-variabler uten verdier
web/                Next.js-appen (app/, components/, core/, extract/, storage/, api/, i18n/, styles/)
proxy/              FastAPI-Proxy (app/, fixtures/, recordings/, scripts/, tests/)
e2e/                Playwright-tester og test-imaget (screenshots/: skriptet for skjermbildet, ikke en test)
scripts/test.sh     kjører alle testsuitene i test-tjenesten
reference-notes/    referansenotater (DR-3)
.docs/              planleggingsdokumenter (PRD, arkitektur, UX, stories)
.docs/quality/      rubrikk og rapport for innholdskvaliteten (Story 5.1)
.docs/qa/           manuelle testpass og prøvekjøring fra ren klon
.docs/screenshots/  skjermbildet i denne README-en
.logs/              sesjonslogger fra utviklingen med KI, og åpne punkter (issues.md)
.github/            CI (workflows/ci.yml)
```

## App-skallet

- **Skall:** `web/components/AppShell/` rendrer hele appen i nettleseren (først etter mount). Rekkefølgen er alltid lenken «Gå til hovedinnhold» → topplinje → `main`. Hver side bruker `Screen`, som setter `document.title` og flytter fokus til sidens `h1`. Under 768 px samles topplinjen i en «Mer»-meny.
- **Tekst:** all synlig tekst ligger i `web/i18n/messages.ts` og hentes med `t("nøkkel")`. Nøklene følger Microcopy-tabellen i EXPERIENCE.md.
- **Designtokens:** `web/styles/tokens.css` er hentet fra frontmatter i DESIGN.md (`:root` = lys, `[data-theme="dark"]` = mørk). Komponentene bruker bare `var(--token)` i sin egen CSS Module, aldri hex-farger. En Vitest-test sjekker at tokens.css stemmer med DESIGN.md.
- **Samtykke:** første gang appen åpnes, vises en dialog som sier at notater sendes til OpenRouter (og hvilken modell). Valget lagres i nettleseren (`web/storage/settings.ts`). Samtykket kan trekkes tilbake, eller gis senere, under *Innstillinger › Samtykke*.
- **Dine notater:** Start (og merkenavnet i topplinjen) viser notatene som er lagret i nettleseren, unntatt arkiverte, som rader med tittel og «Sist øvd i dag», «Sist øvd i går», «Sist øvd for n dager siden» eller «Ikke øvd ennå» (`web/core/notesList.ts`). Sist øvde står øverst, aldri øvde nederst, og like plasser sorteres på tittel. I demomodus vises bare demonotatene, ellers bare de vanlige. Tittelen er en lenke over hele raden; den åpner notatoversikten rett fra IndexedDB, uten kall til Proxy-en. Når siste svar i en runde lagres, settes notatets «sist øvd» i den samme transaksjonen. Under listen står «Legg til et notat» med slippsonen. Uten lagrede notater vises «Dine notater: ingen ennå» i stedet.
- **Klar for eksamen:** mens et notat er åpent (notatoversikten, runden og Resultat), viser topplinjen (fra 768 px) «Klar for eksamen n %» foran «Innstillinger», og på mobil står det i stripen øverst i fanen «Studier» etter notatnavnet. Notatoversikten viser det i større skrift øverst i studiepanelet, over «Start runde», og hver rad i «Dine notater» får det i metalinja («Sist øvd i går · Klar for eksamen 63 % · 2 begreper uten verifiserte elementer»). Tallet er begreper du kan («kan») delt på begreper med verifiserte elementer, som et helt prosenttall der halve runder opp (`web/core/readiness.ts`). Det regnes ut på nytt ved hver visning og lagres aldri, så det stiger med en gang du trykker «Kunne det» eller svarer riktig, og synker når et begrep du kunne blir «usikker». Før første runde står det 0 %. Har minst ett begrep ingen verifiserte elementer, står antallet rett etter («1 begrep uten verifiserte elementer»), så en høy score ikke skjuler hull. Har ingen begreper verifiserte elementer, vises verken tall eller merknad.
- **Uferdig runde:** lukker eller laster du inn fanen midt i en runde, ligger svarene du har gitt, lagret. Når du åpner notatet igjen (fra «Dine notater» eller ved å laste inn notatoversikten), står det «Du har en uferdig runde (n av m besvart).» under «Klar for eksamen», der «Start runde» ellers står. «Fortsett» åpner runden ved første ubesvarte kort eller spørsmål; «Ny runde» avbryter den gamle runden (svarene og «kan»/«usikker» beholdes) og starter en ny. En runde uten svar gir ikke banneret. Har en annen fane laget kortene på nytt, starter «Start runde» fra det nye studiesettet; er runden du står i avbrutt eller fullført i en annen fane, sendes du tilbake til notatoversikten neste gang du svarer.
- **Last opp notat:** Start tar imot én fil (velg eller slipp): `.txt`, `.md`, `.docx` og PDF med tekst. Filen sjekkes i nettleseren før noe sendes: maks 10 MB og 150–15 000 ord, ellers vises en feilmelding ved slippsonen. Skannede PDF-er (under 100 tegn tekst per side i snitt) avvises; det finnes ingen OCR. Korrupte og passordbeskyttede filer gir «Filen kunne ikke leses». Teksten trekkes ut i en Web Worker (`web/extract/`, avbrytes etter 15 s): `.docx` med mammoth og htmlparser2 (én linje per tabellrad, celler skilt med ` | `), PDF med unpdf (topptekst og bunntekst som går igjen på minst halvparten av sidene fjernes). Alt deles i avsnitt etter reglene i `web/core/passages.ts`. Ikke med i v1: formler (Word-ligninger, OMML) og topptekst/bunntekst i Word-filer. Fotnoter og sluttnoter i Word-filer kommer med, men som de siste avsnittene i notatet, ikke ved [n]-merket i teksten. Testfilene ligger i `reference-notes/` (se `reference-notes/README.md`).
- **Lim inn tekst:** under slippsonen står feltet «Lim inn tekst» med knappen «Lag kort og quiz». Teksten går gjennom de samme reglene som en `.txt`-fil (`web/extract/text.ts` › `extractPastedText`, rett i nettleseren, uten Web Worker): 150–15 000 ord, ellers vises feilen under feltet («Feltet er tomt. Lim inn teksten du vil øve på.» når det er tomt), og teksten blir stående. Tittelen er første linje som ikke er tom (høyst 80 tegn), og notatet lagres med `sourceType: "paste"`; der en fil viser «tittel.txt», viser et innlimt notat bare tittelen. Er samme tekst lastet opp som `.txt` før, gir den samme Note Hash og åpner det lagrede notatet med filtittelen (se «Kjent notat»). Ellers går den videre som en fil (samtykke, nøkkel, *Genererer*). Mens noe behandles, er både feltet, knappen og slippsonen sperret (D-31).
- **Lag kort og quiz:** når filen er godkjent, sjekker appen først samtykke og at Proxy-en har en API-nøkkel (`web/core/gate.ts`). Nøkkelen leses fra `GET /api/status`, som nettleseren henter ved oppstart (tre forsøk med 1 s mellomrom, høyst 5 s per forsøk). Slippes en fil før svaret har kommet, venter appen på det i stedet for å melde at nøkkelen mangler. Demomodus og manglende samtykke venter ikke. Mangler noe av dette, vises feilen ved slippsonen og ingenting sendes. Ellers vises *Genererer* («Lager kort og quiz») med en tidsbasert fremdriftslinje, og nettleseren sender én `POST /api/study-set` (`web/api/studySet.ts`, avbrytes etter 90 s eller når du forlater skjermen, ingen automatiske nye forsøk). Svaret sjekkes i nettleseren (sitatkontroll og minstekrav), og notatet og studiesettet lagres sammen i én IndexedDB-transaksjon i nettleseren (`web/storage/db.ts`, databasen `torsa`). Er notatet lagret fra før, men med en annen cache-nøkkel (ny modell eller promptversjon), eller trykker du «Prøv igjen», byttes notatets tekst og studiesett ut i den samme transaksjonen: tittel, viktighet og sist øvd beholdes, et arkivert notat blir synlig igjen, fremdrift for begreper som ikke finnes i det nye settet fjernes, og en aktiv runde for notatet blir avbrutt (svarene beholdes). Deretter åpnes `/notat/{noteHash}`. Notatoversikten (`web/components/NoteOverview/`) leser notatet og studiesettet fra IndexedDB og viser notatets tittel, et studiepanel med sammendragspunkter (hvert med sitat og «Kilde: Pn») og nøkkelbegreper sortert etter sentralitet (hvert med mestringsmerket «ny», «usikker» eller «kan», eller «ingen verifiserte elementer» når ingen elementer besto sitatkontrollen), og et kildepanel med notatets avsnitt P1, P2 … Klikker du på «Kilde: Pn» (eller trykker Enter), ruller kildepanelet til avsnittet, sitatet markeres og avsnittet får fokus. Øverst i kildepanelet står «Viser Pn fra sammendraget» med «Tilbake til sammendraget»; den knappen eller Esc i kildepanelet setter fokus tilbake på henvisningen. På mobil bytter hoppet til fanen «Kilde», og tilbake går til «Studier». Fra 768 px står kildepanelet til venstre og studiepanelet til høyre; smalere skjermer får fanene «Studier» og «Kilde». «Start runde» setter sammen en runde av inntil ti begreper (usikre først, så nye, så noen du kan; alle kjente gir en repetisjonsrunde), lagrer runden og fremdriften i én IndexedDB-transaksjon og åpner `/notat/{noteHash}/runde/{roundId}` med fokus på «Runde n». Rundeskjermen viser fremdriftslinjen «Runde n · Kort x av y» og mestringsmerket til begrepet, og den leses fra den lagrede runden, så en ny innlasting viser de samme kortene. Kortets forside viser spørsmålet og «Kilde: Pn»; «Snu kortet» viser svaret og sitatet, og «Kunne det» eller «Kunne det ikke» lagrer svaret og begrepets mestring («kan» eller «usikker») i én IndexedDB-transaksjon og går videre til neste kort med fokus på overskriften. Feiler lagringen av et svar, blir kortet stående snudd med den samme feilen. Etter siste kort kommer quizdelen («Runde n · Spørsmål x av y», fokus på overskriften): spørsmålet, «Kilde: Pn» og fire svaralternativer A–D i en fast, tilfeldig rekkefølge per runde. Velger du et alternativ, lagres svaret og begrepets mestring («kan» ved riktig, «usikker» ved feil) i én IndexedDB-transaksjon; rett svar får ✓, et feil valg ✗, «Riktig.» eller «Feil. Rett svar er C.» leses opp, og sitatet vises. Fokus blir stående på valget ditt, og «Neste spørsmål» går videre med fokus på neste overskrift. Etter siste spørsmål er runden ferdig, og «Se resultatet» åpner *Resultat* (`/notat/{noteHash}/runde/{roundId}/resultat`, fokus på «Resultat»): poengsummen «3 av 4 riktige» (riktige svar av quizspørsmålene i runden, regnet i `web/core/score.ts`), knappen «Tilbake til oversikten» og én rad per quizspørsmål med spørsmålet, «Ditt svar: B. …» med ✓ eller ✗, «Rett svar: C. …» når du svarte feil, og sitatet med «Kilde: Pn». «Kilde: Pn» hopper til avsnittet (på mobil til fanen «Kilde»), og «Tilbake til resultatet» eller Esc setter fokus tilbake på henvisningen. Resultat leses fra den lagrede runden, så en ny innlasting viser det samme, og adressen til en ferdig runde byttes ut med Resultat-adressen (en ferdig runde uten quizspørsmål har ikke Resultat, og adressen dens viser fortsatt «Fant ikke notatet»). «Tilbake til oversikten» viser oversikten med oppdaterte mestringsmerker («ny», «usikker» eller «kan» fra den lagrede fremdriften; kan fremdriften ikke leses, står alle på «ny»). «Ny runde» ved siden av starter neste runde rett fra Resultat, på samme måte som «Start runde» på oversikten: runden får neste nummer («Runde 2», «Runde 3» …), begreper du svarte feil på («usikker») kommer først, hvert begrep bruker det quizspørsmålet som er brukt lengst siden, og kan du alle begrepene, blir det en repetisjonsrunde. Går det ikke å starte runden, blir du stående på Resultat med feilen «Det gikk ikke å lage kort og quiz nå.», og knappen kan trykkes igjen. I quizdelen heter siden «Runde n, quiz», og fremdriftslinja fylles på nytt for kortene og for quizen. En ny innlasting viser første ubesvarte spørsmål. Feiler lagringen av et svar, vises feilen og alternativene kan velges igjen. Har runden ingen kort, starter den rett på quizen; har den ingen quizspørsmål, er den ferdig etter siste kort, og du kommer tilbake til oversikten (uten Resultat). Feiler lagringen når runden startes, blir du stående på oversikten med feilen «Det gikk ikke å lage kort og quiz nå.» Har ingen begreper verifisert kilde, vises en feil med «Prøv igjen», som lager studiesettet på nytt fra de lagrede avsnittene. Mangler notatet eller studiesettet, vises «Fant ikke notatet». Feiler noe, lagres ingenting, og *Genererer* viser feilen (fokusert) med knappene «Prøv igjen» og «Tilbake til start»: «Det gikk ikke å lage kort og quiz nå.» ved nettverksfeil, tidsavbrudd, 429/5xx og andre feilsvar, et ugyldig svar eller når lagringen i nettleseren feiler, og «For få kort eller spørsmål kunne knyttes til notatet ditt.» når for få kort eller quizspørsmål består sitatkontrollen. «Prøv igjen» sender en ny forespørsel; appen prøver aldri på nytt av seg selv. Svarer Proxy-en `503 err.noKey` (nøkkelen er fjernet etter oppstart), vises nøkkelfeilen med bare «Tilbake til start». Lastes siden på nytt under genereringen, avbrytes forespørselen, ingenting lagres, og du er tilbake på start.
- **Kjent notat:** laster du opp en fil med samme innhold som et lagret notat (filnavnet spiller ingen rolle), eller velger et eksempelnotat du har valgt før i Demovelger, slår appen opp notatet i IndexedDB før samtykke og nøkkel sjekkes (`web/core/ids.ts` › `lookupKey`, `web/storage/db.ts` › `reopenStoredNote`). Treff betyr samme Note Hash og cache-nøkkel `{noteHash}:{promptVersion}:{model}` fra `GET /api/status` (i demomodus holder det at notatet `demo:{noteHash}` har et gyldig studiesett). Da åpnes notatoversikten med mestringsmerkene, uten kall til Proxy-en og uten samtykke eller nøkkel (uten samtykke bare når `GET /api/status` allerede har svart; appen venter ikke på svaret, og feilen ved slippsonen vises med en gang), og et arkivert notat blir synlig i «Dine notater» igjen. Har cache-nøkkelen endret seg, lages kortene på nytt som beskrevet under «Lag kort og quiz»; feiler det, er de gamle postene urørt. «Prøv igjen» slår aldri opp i cachen. En fullført runde lagrer sin egen kopi av quizspørsmålene, så Resultat viser de samme spørsmålene og poengsummen også etter at studiesettet er byttet ut under samme nøkkel (D-30).
- **Forklar enklere:** på baksiden av et kort (etter «Kunne det ikke» og «Kunne det») og på et besvart quizspørsmål (foran «Neste spørsmål») står knappen «Forklar enklere». Ett trykk sender én `POST /api/simpler` (`web/api/simpler.ts`, avbrytes etter 20 s, ingen nye forsøk av seg selv); trykker du igjen mens den venter, sendes ingenting, og under knappen står «Lager en enklere forklaring …». Forklaringen vises bare hvis den viser til det samme avsnittet som kortet og sitatet består sitatkontrollen mot det lagrede avsnittet (`web/core/simpler.ts`); da kommer teksten, sitatet og «Kilde: Pn» under knappen. Ellers, og ved enhver feil, står «Fant ingen enklere forklaring med verifisert kilde. Her er sitatet fra notatet ditt.» med kortets eget sitat. Forklaringen lagres aldri: den forsvinner ved neste kort eller spørsmål og ved ny innlasting, men blir stående når du bytter til fanen «Kilde» og tilbake. Uten samtykke eller nøkkel sendes ingenting, og feilmeldingen vises. I demomodus kommer forklaringen fra Fixturen, og ingen notattekst sendes (D-33).
- **Lagring:** alt lagres bare i denne nettleseren (`web/storage/`). Noen nettlesere sletter lagrede data etter en tid, eller når et privat vindu lukkes; første gang du kommer til *Dine notater* etter samtykket, står en advarsel om dette under overskriften, og den står alltid under *Innstillinger › Lagring*. Har du appen åpen i flere faner, vinner den siste skrivingen; fanene låser ikke for hverandre. Hver post har en `schemaVersion`, og eldre versjoner gjøres om av testede migreringer (`web/storage/migrate.ts`, ingen ennå fordi versjon 1 er den eneste). Kan en post ikke leses (feil form eller ukjent versjon), slettes bare det notatet med all fremdrift, og *Dine notater* viser «Lagrede data kunne ikke leses og er tilbakestilt.» (åpnes notatet via lenke, står meldingen der i stedet for «Fant ikke notatet»). Mangler IndexedDB (blokkert lagring, noen private vinduer), eller er disken full, bruker appen en database i minnet resten av økta: alt virker, men en stripe under topplinjen sier «Fremgangen din lagres ikke.», og det som er gjort etterpå, forsvinner ved ny innlasting. Er disken full, kopieres alt som er lagret, til minnet først.
- **Demomodus:** se egen seksjon under.
- **Funksjonsflagg:** `web/features.ts` har ett flagg per Should-funksjon (hurtigtaster, «Eksamen om en time», eksport/import, arkiv, viktighet, mørk modus). Alle seks er `true`, så ingen Should-funksjon er kuttet (se «Funksjoner i v1»). Settes et flagg til `false`, skjules funksjonens inngangspunkt.

## Funksjoner i v1

Ut over kjerneløkka over har v1 disse seks Should-funksjonene (Epic 4). Hver av dem står bak sitt flagg i `web/features.ts`.

- **Hurtigtaster** (Story 4.1): i en runde snur Mellomrom kortet, 1 er «Kunne det ikke» og 2 er «Kunne det», og 1–4 velger svar A–D i quizen. Tastene virker når fokus står på overskriften eller inne i kortet eller spørsmålet, ikke på en knapp eller lenke, og aldri mens en dialog eller «Mer»-menyen er åpen. Knappene viser tasten sin. Bryteren «Hurtigtaster» under *Innstillinger › Studier* slår dem av (de er på fra start).
- **Viktighet** (Story 4.2): hver rad i «Dine notater» har en nedtrekksliste med «1 – viktigst», «2 – middels» (standard) og «3 – minst». Listen sorteres på viktighet, deretter på sist øvd. Viktigheten påvirker ikke runder eller «Klar for eksamen».
- **Arkiv** (Story 4.3): «Arkiver» på hver rad i «Dine notater» flytter notatet til arkivet uten å spørre, og meldingen som vises, har «Angre» og «Vis arkiv». Lenken «Arkiv» på Start åpner `/arkiv`, med «Gjenopprett» og «Slett for godt» per notat. Sletting fjerner notatet, studiesettet, fremgangen og rundene i én IndexedDB-transaksjon, etter en bekreftelse som «Ikke spør igjen» eller *Innstillinger › Sletting* slår av.
- **Kveldsmodus** (Story 4.4): knappen med sol- eller måneikon i topplinjen (under 768 px i «Mer») bytter mellom lyst og mørkt tema, og valget lagres i nettleseren. Før du har valgt, følger appen systemets innstilling.
- **Eksport og import** (Story 4.5): under *Innstillinger › Lagring* velger du et notat og trykker «Eksporter». Da lastes en JSON-fil ned med notatet, studiesettet, fremgangen og rundene. «Importer fil» sjekker filen i nettleseren (format, Note Hash, cache-nøkkel og sitatkontroll) og erstatter notatets poster i én transaksjon. En ugyldig fil endrer ingenting («Filen kunne ikke importeres. Fremgangen din er ikke endret.»). Eksempelnotatene kan ikke eksporteres eller importeres.
- **Eksamen om en time** (Story 4.6): knappen ved siden av «Start runde» på notatoversikten starter en runde med de inntil ti mest sentrale begrepene, med usikre først, så nye, så de du kan. Usikre begreper utenfor de ti mest sentrale tas ikke med. Runden viser «Eksamen om en time: de n viktigste begrepene.», og «Ny runde» på Resultat starter deretter en vanlig runde. Knappen vises ikke mens du har en uferdig runde.

## Demomodus

Demomodus lar deg prøve hele løkka uten API-nøkkel og uten at noe sendes til OpenRouter. Svarene kommer fra de innspilte Fixtures i `proxy/fixtures/` (se «Fixtures og modellvalg»).

- **Slik kommer du dit:** trykk «Nei takk, vis demo» i samtykkedialogen første gang appen åpnes, eller «Prøv demomodus» på Start. Begge åpner *Demovelger* (`/demo`, «Velg et eksempelnotat»), som viser de tre eksempelnotatene: «Smidig utvikling og Scrum» (norsk), «Den digitale verden» (norsk) og «Unit testing» (engelsk). Åpnes samtykkedialogen senere fra en lenke eller fra Innstillinger, blir du stående der du var.
- **Hva som skjer:** eksempelnotatet går gjennom den vanlige opplastingen (sjekk, uttrekk i Web Worker, `POST /api/study-set`, sitatkontroll, lagring). Demomodus slås på, og forespørselen sendes med `mode: "demo"`. Proxy-en slår opp `proxy/fixtures/{noteHash}.json` og kjører den gjennom de samme tellereglene som et live-svar, uten nøkkel, uten modellkall og uten å telle mot grensen. Et ukjent notat gir `404 err.demoOnly`, en ødelagt Fixture `502 err.generation`. Nettleseren avgjør aldri selv hva som er et eksempelnotat; det er Note Hash-en og Proxy-ens 404 som avgjør.
- **Egne notater i demomodus:** filen sjekkes som vanlig (størrelse, type, antall ord), og avvises deretter med «Demomodus støtter bare eksempelnotatene.» ved slippsonen. I demomodus sendes aldri notatteksten: forespørselen har `passages: []`, og Proxy-en finner eksempelnotatet bare på Note Hash-en (D-21). Et eget notat forlater derfor ikke nettleseren uten samtykke; bare hashen går til den lokale Proxy-en.
- **Egne poster:** demonotater lagres med nøkkelen `demo:{noteHash}` og cache-nøkkelen `demo:{noteHash}:{promptVersion}:{model}`, og åpnes på `/notat/demo:{noteHash}`. Samme notat i live-modus og demomodus blir derfor to separate notater og studiesett.
- **Av og på:** mens demomodus er på, står lenken «Demomodus» ved siden av merkenavnet i topplinjen. Den går til *Innstillinger › Studier*, der bryteren «Demomodus» (På/Av) slår modusen av eller på med en gang. Valget lagres i nettleseren (`demoMode` i `torsa.settings`). Med demomodus av gjelder samtykke og nøkkel som før: uten samtykke «Du har ikke godtatt …», uten nøkkel «Ingen API-nøkkel er satt opp …».
- **Eksempelfilene:** `web/scripts/copy-samples.ts` (`npm run samples`, kjøres automatisk før `npm run build` og `npm run dev`) kopierer de tre filene byte for byte fra `reference-notes/` til `web/public/samples/` og skriver `manifest.json` (`[{file, title, language}]`). Mappen er git-ignorert. Mangler en kildefil, stopper bygget med feilkode og filnavnet. Derfor bygges `web` fra roten av repoet (`compose.yaml`), og `web-dev` monterer `reference-notes/` skrivebeskyttet.

## Proxy-en

- **`GET /api/status`** svarer `keyConfigured`, `model`, `provider` og `promptVersion`. Proxy-en starter uten nøkkel; OpenRouter-klienten bygges først når en generering trenger den.
- **`POST /api/study-set`** tar `{mode, noteHash, passages}` (`mode` `"live"` eller `"demo"`, `noteHash` 64 små heks-tegn, 1–15 000 avsnitt `{id: "p<n>", text}` i live-modus (i demomodus sender nettleseren `[]`, og avsnittene brukes ikke) med unike `id`, til sammen høyst 1 000 000 tegn) og svarer med et studiesett: 5–15 nøkkelbegreper etter sentralitet, hvert med 1–2 kort og 1–2 quizspørsmål (nøyaktig 4 valg), 5–10 sammendragspunkter på høyst 40 ord, `language`, `model` og `promptVersion`. Modellen kalles via OpenRouter med `zdr: true`, `data_collection: "deny"` og `require_parameters: true`, JSON-skjema-svar og uten `temperature`/`top_p`. Notatteksten sendes bare som JSON-data mellom `<note_passages>` og `</note_passages>` i brukermeldingen, aldri i systemprompten (`proxy/app/prompts/`). Svaret sjekkes mot skjemaet og tellereglene (`proxy/app/rules.py`); ugyldige quizspørsmål og for lange sammendragspunkter fjernes, og overskytende elementer kuttes. Sitatkontroll og ID-er gjøres i nettleseren (Story 1.8).
- **`POST /api/simpler`** (Story 3.6, D-33) tar `{mode, noteHash, itemId, passage: {id, text}, item: {question, answer, quote}}` (i demomodus `passage` og `item` som `null`) og svarer `{text, passageId, quote, language, model, promptVersion}`. Live: ett modellkall med `SIMPLER_TIMEOUT_S` (15 s), aldri nytt forsøk, samme ruting og avgrensning som studiesettet (avsnittet og elementet som JSON-data mellom `<note_item>` og `</note_item>`, egne prompter `proxy/app/prompts/simpler-*.md`). Et svar som viser til et annet avsnitt enn det som ble sendt, eller har et tomt felt, avvises. Demo: `fixtures/{noteHash}.json › simpler[itemId]` gjennom den samme sjekken, uten nøkkel og uten å telle mot grensen. Alle feil er `{code: "simpler.fail"}`: `400` (ugyldig forespørsel), `404` (demo uten Fixture eller oppføring), `502`, `503` (ingen nøkkel) og `504` (tidsavbrudd), og på denne stien også vernets `403`, `413` og `429` og en uventet `500`.
- **Tidsfrister og nytt forsøk:** hvert modellkall har `GENERATION_TIMEOUT_S` (40 s), hele forespørselen 85 s (fast). Ugyldig svar, avvisning, avkuttet svar, 429/5xx, nettverksfeil eller tidsavbrudd gir ett nytt forsøk, men bare hvis minst 40 s gjenstår. Høyst 2 modellkall per forespørsel.
- **Feil** er alltid `{code}`: `400 err.generation` (ugyldig forespørsel), `404 err.demoOnly` (`mode: "demo"` for et notat uten Fixture, se «Demomodus»), `503 err.noKey` (ingen nøkkel), `502 err.generation` (ugyldig svar eller leverandørfeil), `504 err.generation` (tidsavbrudd), `500 err.generation` (uventet feil i Proxy-en), og fra vernet `403`, `413` og `429`, alle `err.generation`. En `OPENROUTER_MODEL` uten støtte for JSON-skjema-svar gir `502 err.generation` på hver forespørsel, uten nytt forsøk.
- **Vern** (sjekkes i denne rekkefølgen før ruten kjører):
  1. **Opphav:** en forespørsel med `Origin` utenfor `ALLOWED_ORIGINS` gir `403 err.generation`, uansett metode. Uten `Origin` slipper bare `GET`, `HEAD` og `OPTIONS` gjennom (som healthcheckens `GET /api/status`); en `POST` uten `Origin` gir 403. Det finnes ingen CORS: appen og Proxy-en deler opphav via Next.js.
  2. **Størrelse:** en body over 8 MiB, oppgitt eller strømmet, gir `413 err.generation`.
  3. **Takt:** høyst `RATE_LIMIT_PER_MIN` (10) live-`POST`-er per opphav i et glidende vindu på 60 s; den neste gir `429 err.generation` uten modellkall. Demo-forespørsler (`mode: "demo"`) og `GET` telles ikke. Ugyldige live-forespørsler telles. Telleren ligger bare i minnet og nullstilles ved omstart.
  
  `Origin` er ingen autentisering, siden `curl` kan sette den. Vernet stopper andre nettsider i nettleseren (også DNS rebinding) fra å bruke nøkkelen; portene er bare bundet til `127.0.0.1`.
- **Logg:** én linje per forespørsel med metode, sti, status, varighet og eventuell feilkode. Aldri notattekst, modellsvar eller feiltekst. Proxy-en skriver ingen filer og har ingen telemetri (ingen Logfire- eller OpenTelemetry-SDK, ingen instrumentering; se D-7). `proxy/tests/test_retention.py` sjekker dette.
- **`PROMPT_VERSION`** (`proxy/app/config.py`, nå `4`) økes ved hver endring i studiesett-promptene (`system.md`, `user.md`). Forklar enklere har sin egen, `SIMPLER_PROMPT_VERSION` (nå `1`), som økes ved endring i `simpler-*.md`; den inngår ikke i cache-nøkkelen.

Nettleseren kaller bare relative `/api/*`-stier. Next.js videresender dem til Proxy-en (`http://proxy:8000`) på Compose-nettverket. Bare `web` er publisert, på `127.0.0.1:3000`.

## Kontrakt

Pydantic-modellene i `proxy/app/schemas.py` er eneste kilde for API-kontrakten. `web/api/schema.d.ts` genereres og committes. Tjenesten `contract` i `compose.yaml` kjører i test-imaget uten nettverk, så den trenger bare Docker og virker i alle skall:

```sh
docker compose run --rm --build contract
```

CI genererer filen på nytt og feiler hvis den avviker fra det som er committet.

## Fixtures og modellvalg

`proxy/fixtures/{noteHash}.json` er innspilte svar for de tre referansenotatene (demomodus, se «Demomodus», og testene uten nøkkel). Hver fil har nøyaktig `{studySet, simpler, model, promptVersion}`, der `studySet` er modellens rå utkast og `simpler` er `{itemId: rått svar}` for hvert verifiserte kort og quizspørsmål (Story 3.6, D-33). Kandidatopptakene for hver modell ligger i `proxy/recordings/<modell med / byttet til __>/`; bare vinneren kopieres til `proxy/fixtures/`, så Proxy-imaget får bare den.

Innspillingen går i fire steg og trenger Node og uv lokalt (test-imaget har ingen vei ut). Steg 2 kjøres én gang per kandidatmodell og er det eneste steget som trenger nøkkel; den leses bare fra miljøvariabelen `OPENROUTER_API_KEY`. Skriptene skriver bare ut antall og tider.

```sh
cd web && npm run export-passages            # 1. avsnitt fra den ekte uttrekkingen -> proxy/recordings/passages.json (+ edge-passages.json for injeksjonsnotatet)
cd ../proxy && uv run --frozen python scripts/record_fixtures.py --model anthropic/claude-haiku-5.5   # 2. ett forsøk per notat; gjenta med --model for hver kandidatmodell
cd ../web && npm run evaluate                # 3. sammenligning, uten nøkkel og uten nettverk
cd ../proxy && uv run --frozen python scripts/record_fixtures.py --promote anthropic__claude-haiku-5.5   # 4. vinneren til proxy/fixtures/
cd ../web && npm run export-simpler-items    # 5. element-ID-er fra den ekte verifyStudySet -> proxy/recordings/simpler-items.json
cd ../proxy && uv run --frozen python scripts/record_fixtures.py --simpler   # 6. ett Forklar enklere-kall per element (nøkkel) -> fixtures/*.json › simpler
```

`npm run evaluate` viser per modell og notat andelen sitater som består sitatkontrollen (målt på studiesettet etter Proxy-ens trimming, `validated` i opptaket), hvor mange kort, quizspørsmål og sammendragspunkter som overlever `verifyStudySet`, resultatkoden og genereringstiden, og et snitt per modell. Valgregelen er, i rekkefølge: høyest gjennomsnittlig andel beståtte sitater, blant modellene der ingen notater havner under minstekravet (`err.tooFewItems`); deretter flest overlevende elementer; deretter raskest generering. `--promote` nekter hvis et opptak mangler, feilet, ble avvist av tellereglene eller har en annen `promptVersion` enn den gjeldende, og erstatter da ingenting. Vinneren blir standardmodell i `proxy/app/config.py`, `compose.yaml` og tabellen over.

**Resultat 2026-11-24** (`PROMPT_VERSION` 2): `anthropic/claude-haiku-5.5` er valgt. Den fikk 100 % beståtte sitater og 71 overlevende elementer, og alle tre notatene besto (18–33 s per notat). `google/gemini-3.5-flash-lite` var raskere, men fikk 65 % i snitt, og `nb-smidig-scrum.md` feilet. `openai/gpt-6-luna` fikk tidsavbrudd (40 s) på alle tre. Detaljene står i D-15.

**Resultat 2026-12-02** (`PROMPT_VERSION` 4, Story 5.1): Proxy-en slår nå av reasoning (`openrouter_reasoning: {enabled: false}`), og `MAX_OUTPUT_TOKENS` er 8 000 (D-42). Regelen for antall nøkkelbegreper i `prompts/system.md` ber nå om å dekke hele notatet, og Proxy-en beholder de 15 høyest rangerte begrepene i stedet for å avvise et sett med flere (D-43). Fixturene er spilt inn på nytt med `anthropic/claude-haiku-5.5` (steg 1–6). Alle tre notatene besto med 90–100 % beståtte sitater og 110 overlevende elementer, og det tregeste kallet tok 22,3 s (før: 36,2 s av 40). Innholdskvaliteten er målt etter [rubrikken](.docs/quality/rubric.md), og resultatet står i [kvalitetsrapporten](.docs/quality/report.md): begrepsdekningen (SM-1) er i snitt 82–88 % per notat over fire kjøringer, stikkprøven (SM-2) 29 av 30 og sitatkontrollen (SM-3) 90–100 %.

Tid, tokens og injeksjonssjekken måles med `cd proxy && uv run --frozen python scripts/measure_generation.py --model anthropic/claude-haiku-5.5 --runs 3` (nøkkel kreves). Skriptet skriver bare ut tall, tider, feiltyper og ja/nei for markøren. I `proxy/recordings/measurements/<modell>.json` lagrer det i tillegg navnene på begrepene som overlever, for SM-1.

**Steg 5–6** (Story 3.6) fyller `simpler` i Fixturene med Fixturens egen modell; `--promote` nullstiller `simpler`, så de må kjøres igjen etter den, og når `SIMPLER_PROMPT_VERSION` økes. Innspilt 2026-12-02: 95 av 95 elementer, alle består nettleserens sitatkontroll (`web/scripts/export-simpler-items.test.ts` og `proxy/tests/test_fixtures.py` sjekker det).

**Spill inn på nytt** (alle tre stegene, så `--promote`) når `PROMPT_VERSION` økes, når standardmodellen byttes, eller når uttrekkingen endrer avsnittene til et referansenotat. `web/extract/fixtures.test.ts` feiler, med notat og hasher, når Fixtures eller `passages.json` ikke lenger stemmer med referansenotatene, og `proxy/tests/test_fixtures.py` feiler når en Fixture har feil form, feil `promptVersion` eller en annen modell enn standardmodellen.

## CI

GitHub Actions (`.github/workflows/ci.yml`) kjører testkommandoen og kontraktsjekken på hver PR og hver push til `main`. `main` har ingen branch-beskyttelse (avklart med faglærer, se D-10 i `.docs/deviations.md`). En PR merges derfor bare når CI er grønn, og det er en arbeidsregel. GitHub håndhever den ikke.

## Begrensninger

- **Formler i Word-filer** (OMML) blir borte når teksten trekkes ut.
- **Topptekst og bunntekst i Word-filer** tas ikke med.
- **Fotnoter og sluttnoter** i Word-filer kommer med, men som de siste avsnittene i notatet, ikke ved [n]-merket i teksten.
- **Skannede PDF-er** avvises; det finnes ingen OCR.
- **Med vilje bare kjernen:** et studiesett har høyst 15 nøkkelbegreper, hvert med 1–2 kort og 1–2 quizspørsmål (`proxy/app/rules.py`). Appen dekker altså ikke hele notatet.
- **Live-modus sender notatet ut:** med samtykke og nøkkel sendes notatteksten til OpenRouter, og kallene koster penger på nøkkelen (opprett den med en kredittgrense). Demomodus sender ingen notattekst.
- **Flere faner:** har du appen åpen i flere faner, vinner den siste skrivingen. Fanene låser ikke for hverandre.
- **Sletter du nettleserens lagrede data** for appen, slettes også notatene og fremgangen din. Noen nettlesere gjør det selv etter en tid, eller når et privat vindu lukkes. Eksporter et notat (se «Funksjoner i v1») hvis du vil ha en kopi.
- **Ingen synkronisering:** fremgangen ligger bare i nettleseren du bruker. Den følger ikke med til en annen nettleser eller maskin, med mindre du eksporterer og importerer den.

## Videre arbeid

- **Velge antall flashcards:** i Tors selvtest av tidsbesparelsen (ett notat forberedt med appen og ett for hånd, [sesjonslogg](.logs/lysebo/923-2026-12-03-08-48-14-sm-6-selvtest.md)) føltes 8 kort for få mot de 20 han laget for hånd. Antallet er begrenset med vilje, for å holde seg til det mest sentrale (`MAX_CONCEPTS` 15 og `MAX_ITEMS_PER_KIND` 2 i `proxy/app/rules.py`). En ny prompt ville også gjort de målte resultatene for innholdskvaliteten ugyldige ([kvalitetsrapporten](.docs/quality/report.md)). At brukeren selv velger antall kort, er derfor ført opp som videre arbeid og ikke bygget i v1.

## Dokumentasjon

- **Planlegging:** [produktbrief](.docs/planning-artifacts/briefs/brief-G75-andersen-drage-2026-09-24/brief.md), [PRD](.docs/planning-artifacts/prds/prd-G75-andersen-drage-2026-11-05/prd.md), [EXPERIENCE.md](.docs/planning-artifacts/ux-designs/ux-G75-andersen-drage-2026-11-10/EXPERIENCE.md) (opplevelse og Microcopy), [DESIGN.md](.docs/planning-artifacts/ux-designs/ux-G75-andersen-drage-2026-11-10/DESIGN.md) (designtokens og komponenter), [arkitekturen](.docs/planning-artifacts/architecture/architecture-G75-andersen-drage-2026-11-18/ARCHITECTURE-SPINE.md) og [epics og stories](.docs/planning-artifacts/epics.md). Planleggingsdokumentene er oppdatert slik at de beskriver appen slik den er levert (Story 5.3b-1 og 5.3b-2, 2026-12-03). Endringene er merket med avviket de kommer fra (D-n) i [.docs/deviations.md](.docs/deviations.md), eller med kilden der det ikke finnes et avvik. Der et planleggingsdokument likevel avviker fra appen, gjelder [.docs/deviations.md](.docs/deviations.md).
- **Avvik fra planen:** [.docs/deviations.md](.docs/deviations.md), med begrunnelse for hvert avvik.
- **Specs per story og fiks:** [.docs/implementation-artifacts/](.docs/implementation-artifacts/), med review-funn i hver specs «Review Triage Log».
- **Sesjonslogger:** [.logs/](.logs/), og åpne punkter i [.logs/lysebo/issues.md](.logs/lysebo/issues.md).
- **Manuelle testpass:** [.docs/qa/](.docs/qa/). [Tastatursjekklisten](.docs/qa/keyboard-checklist.md) går gjennom hele UJ-1 uten mus (Story 5.2): i Chromium ved full bredde, 320 px, 200 % zoom og i tvungne farger (forced colors), i Firefox ved full bredde og 200 % zoom ([D-44](.docs/deviations.md)), og med et kort NVDA-pass over samtykke, et kort, et quizsvar og resultatet. Kjørt 2026-12-03 av Tor, uten feil.
- **Innholdskvalitet:** [rubrikken](.docs/quality/rubric.md) og [kvalitetsrapporten](.docs/quality/report.md).
- **Tester:** Vitest ved siden av koden i [web/](web/) (`web/**/*.test.ts` og `*.test.tsx`), pytest i [proxy/tests/](proxy/tests/) og Playwright i [e2e/](e2e/). Alle kjøres med `docker compose run --rm test`.
- **QA-logg:** [.docs/qa-log.md](.docs/qa-log.md), feil i KI-generert kode som review, manuelle testpass og fiks-PR-er fant. Feil med alvorlighet high og medium er beskrevet hver for seg (hva som var galt, hvordan den ble funnet og hvordan den ble rettet); low er talt opp per spec.
