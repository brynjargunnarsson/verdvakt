# Bílastæði – frumgerð

Frumgerð af appi sem greiðir fyrir gjaldskyld stæði Bílastæðasjóðs Reykjavíkur
(svipað og EasyPark/Parka). **Öll ytri kerfi eru hermd (mock)** á bak við
viðmót sem auðvelt er að skipta út þegar samningur og API-aðgangur liggur fyrir.

> ⚠️ Gjaldskrá, gjaldskyldutímar og mörk gjaldsvæða eru **staðgengilsgildi**.
> Þau hafa ekki verið sannreynd og þarf að bera saman við
> [reykjavik.is/bilastaedasjodur](https://reykjavik.is/bilastaedasjodur).

Tækni: Expo SDK 58 (React Native 0.88) · TypeScript · Expo Router · Zustand ·
AsyncStorage · Jest.

---

## Keyrsla

```bash
cd bilastaedi
npm install
npx expo start
```

Skannaðu QR-kóðann með **Expo Go** (iOS: myndavélin, Android: Expo Go appið).
Expo Go þarf að styðja SDK 58, svo uppfærðu Expo Go ef það neitar að opna verkefnið.

| Skipun | Hvað gerist |
|---|---|
| `npm test` | Einingapróf (Jest) |
| `npm run typecheck` | TypeScript-athugun |
| `npm run web` | Keyrir í vafra (til prófunar; staðsetning og tilkynningar virka takmarkað) |

**Til að prófa:**
- Skráðu bíl (t.d. `AB-123`) og hermt kort. Sláðu aðeins inn síðustu 4 tölurnar, aldrei raunverulegt kortanúmer.
- Kort sem endar á **0000** er alltaf hafnað, svo þú getur séð villuflæðið („Reyna greiðslu aftur“).
- Hermda bílastæðakerfið bregst með 0,4–1,2 sek. töf og ~8% líkum á netvillu. Stilltu þetta í `src/config/providers.ts`.

---

## Hvar er gjaldskráin og svæðin?

| Skrá | Innihald |
|---|---|
| `src/config/tariffs.ts` | **Gjaldskrá:** svæði P1–P4, kr./klst., gjaldskyldutími virka daga / laugardaga / sunnudaga / frídaga, listi yfir frídaga og námundun (`BILLING`). Allt staðgenglar. |
| `src/config/zones.geo.json` | **Mörk gjaldsvæða** (GeoJSON-polygonar, `[lengd, breidd]`). Grófir ferhyrningar umhverfis miðborgina, ekki raunveruleg mörk. `priority` ræður þegar svæði skarast (P1 inni í P2 o.s.frv.). |
| `src/config/fees.ts` | Þjónustugjald (kr. á stöðu), áminningatímar, valkostir hámarkstíma. |
| `src/config/providers.ts` | Töf og villutíðni hermdra kerfa, og flaggið `USING_MOCK_PROVIDERS`. |
| `src/i18n/is.ts` | **Allir textar appsins.** Til að bæta við ensku: búa til `en.ts` með sömu lyklum (gerðin `Strings`) og skrá hana í `src/i18n/index.ts`. |

Tímar eru í Reykjavíkurtíma. Ísland er á UTC+0 allt árið, svo kóðinn reiknar
með UTC og niðurstaðan er sú sama óháð tímabelti símans.

---

## Möppuskipan

```
bilastaedi/
├─ src/app/                     Skjáir (Expo Router)
│  ├─ (tabs)/index.tsx          Forsíða – virk staða alltaf efst, „Leggja“
│  ├─ (tabs)/saga.tsx           Fyrri stöður
│  ├─ (tabs)/stillingar.tsx     Bílar, kort, þema, áminningar
│  ├─ leggja.tsx                Velja bíl + svæði (GPS-tillaga) + hámarkstími
│  ├─ stada/[id].tsx            Virk staða í fullri stærð
│  ├─ kvittun/[id].tsx          Kvittun, deila, endurtaka greiðslu
│  ├─ bilar/[id].tsx            Nýr bíll (id = "nyr") eða breyta
│  ├─ kort.tsx                  Hermt greiðslukort
│  └─ svaedi.tsx                Gjaldsvæði og gjaldskrá
├─ src/domain/                  Hrein föll og gagnalíkan (engin React/Expo)
│  ├─ types.ts                  Vehicle, Zone, ParkingSession, Receipt, PaymentMethod
│  ├─ pricing.ts                Gjaldútreikningur
│  ├─ plate.ts                  Staðfesting bílnúmera
│  ├─ geo.ts                    Punktur-í-polygon → tillaga að svæði
│  └─ card.ts, vehicles.ts
├─ src/providers/               ← YTRI KERFI
│  ├─ index.ts                  EINI staðurinn sem velur útfærslur
│  ├─ errors.ts                 ProviderError + villukóðar
│  ├─ parking/ParkingProvider.ts, MockParkingProvider.ts
│  └─ payment/PaymentProvider.ts, MockPaymentProvider.ts
├─ src/services/                Ferlar: ljúka stöðu + greiða, áminningar, kvittunartexti
├─ src/store/                   Zustand stores, vistuð í AsyncStorage
├─ src/components/, hooks/, theme/, lib/, i18n/
└─ __tests__/                   Jest-próf
```

### Flæði: „Ljúka stöðu“
1. `ParkingProvider.stopParking()` skilar **endanlegu gjaldi** frá kerfinu. Ef þetta mistekst helst staðan virk og notandi getur reynt aftur.
2. Þjónustugjaldi er bætt við (`calculateTotals`).
3. `PaymentProvider.charge()` rukkar kortið, með stöðu-id sem tilvísun svo ekki sé rukkað tvisvar.
4. Kvittun verður til. Ef greiðsla mistókst er hún merkt „Ógreitt“ og hægt er að reyna aftur.

Kostnaðurinn sem birtist á meðan staða varir er **áætlun** reiknuð í appinu
(`domain/pricing.ts`). Endanlegt gjald kemur alltaf frá provider.

### Gjaldútreikningur (`src/domain/pricing.ts`)
Tímabilinu er skipt eftir dögum og hver dagur skaraður við gjaldskyldutíma
síns dags (virkur dagur / laugardagur / sunnudagur / frídagur). Gjald =
gjaldskyldar mínútur (námundað upp að byrjaðri mínútu) × kr./klst. ÷ 60,
námundað í heilar krónur. Prófin ná m.a. yfir lok gjaldskyldutíma, miðnætti,
helgar, frídaga og margra daga stöður.

---

## Hvað þarf að skipta út þegar samningur við Bílastæðasjóð liggur fyrir

### 1. Bílastæðakerfið → `BilastaedasjodurProvider`
- **Búa til** `src/providers/parking/BilastaedasjodurProvider.ts` sem útfærir `ParkingProvider` (`getZones`, `startParking`, `stopParking`, `getActiveSession`).
- **Skrá** hann í `src/providers/index.ts` í stað `MockParkingProvider` og setja `USING_MOCK_PROVIDERS = false` í `src/config/providers.ts`.
- Varpa villum API-sins í `ProviderErrorCode` (`src/providers/errors.ts`) svo íslensku villuskilaboðin virki.
- Kröfur sem viðmótið gerir (sjá athugasemdir í `ParkingProvider.ts`): `stopParking` þarf að vera idempotent, endanlegt gjald á að koma frá kerfinu, og kerfið lýkur stöðu við `maxEndAt` (annars þarf appið að gera það, sjá `capabilities.serverSideMaxEnd`).
- **Mikilvægt:** API-lyklar Bílastæðasjóðs mega ekki vera í appinu. Í raunútgáfu talar `BilastaedasjodurProvider` við **eigin bakenda** sem geymir lyklana og talar við Bílastæðasjóð. Bakendinn þarf líka notendaauðkenningu, sem er ekki til í þessari frumgerð.
- Eyða má `MockParkingProvider.ts` og `src/providers/simulation.ts` þegar hermirinn er ekki lengur notaður í þróun.

### 2. Gjaldskrá og svæði
- `src/config/tariffs.ts`: sannreyna eða skipta út öllum gildum, eða sækja þau úr API í gegnum `getZones()` (appið notar þá config-gildin aðeins sem varagildi). Setja `TARIFFS_ARE_PLACEHOLDERS = false`.
- `PUBLIC_HOLIDAYS`: bæta við hreyfanlegum frídögum (páskar, uppstigningardagur o.fl.) eða sækja úr API.
- `BILLING.roundUpToMinutes`: staðfesta hvernig Bílastæðasjóður námundar.
- `src/config/zones.geo.json`: skipta út fyrir raunveruleg mörk gjaldsvæða (frá Bílastæðasjóði eða opnum gögnum borgarinnar). Halda sniðinu `properties.zoneId` / `priority`, eða breyta `src/domain/geo.ts`.

### 3. Greiðslur → t.d. Teya eða Rapyd
- **Búa til** útfærslu á `PaymentProvider` (`src/providers/payment/PaymentProvider.ts`) og skrá hana í `src/providers/index.ts`.
- **Skipta út kortaskjánum** `src/app/kort.tsx` fyrir hýsta kortaskráningu greiðsluþjónustunnar (SDK eða vefsýn með 3-D Secure). Appið á aldrei að meðhöndla fullt kortanúmer. `PaymentMethod` geymir aðeins token, tegund, síðustu 4 tölur og gildistíma.
- Rukkun ætti að fara fram á bakenda, ekki beint úr appinu.
- Ákveða þjónustugjald í `src/config/fees.ts`.

### 4. Annað sem bakendi kallar á
- **Saga/kvittanir** eru aðeins vistaðar í símanum (`src/store/sessions.ts`). Með bakenda ættu þær að koma þaðan, svo þær fylgi notanda milli tækja og sé hægt að senda formlegar kvittanir.
- **Tilkynningar** eru staðbundnar og tímasettar í símanum (`src/services/notifications.ts`). Ef kerfið lýkur stöðu sjálft, eða bílahús bætast við, þarf push-tilkynningar. Þær krefjast development build; Expo Go styður þær ekki.

### 5. Bílahús (hliðakerfi) – ekki útfært
Gert er ráð fyrir þeim í hönnuninni:
- `Zone.kind = 'garage'` og `ParkingSession.source = 'gate'` (`src/domain/types.ts`).
- `ParkingProvider.capabilities.garages` og valfrjálsa aðferðin `subscribeToSessionEvents()` fyrir stöður sem hefjast og ljúka við hlið (t.d. með númeraplötulestri) en ekki í appinu.
- `startParking` hafnar `garage`-svæðum, og „Leggja“-skjárinn sýnir aðeins `street`-svæði.

---

## Þekktar takmarkanir frumgerðar
- Prófað með Jest, TypeScript, Metro-byggingu fyrir iOS/Android og sjálfvirkri gegnumkeyrslu í vafra. **Ekki prófað á raunverulegum síma.**
- Engin notendaauðkenning og engin samstilling milli tækja.
- Eitt greiðslukort í senn (gagnalíkanið styður fleiri).
- Staðfesting bílnúmera fylgir almennu sniði (AB123 / ABC12) og einkanúmerum (2–6 stafir). Reglur Samgöngustofu hafa ekki verið sannreyndar til hlítar.
