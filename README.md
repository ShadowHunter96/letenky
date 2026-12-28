# Letenky z Prahy do 300 Kč

Web: https://shadowhunter96.github.io/letenky/

Stránka hledá nejlevnější jednosměrné lety z Prahy (PRG) do 300 Kč, last minute lety s odletem do 14 dnů a nejlevnější let do každé přímé destinace. Čte soubor `public/data/flights.json`, který vytváří `npm run update-flights`:

- **Ryanair:** seznam přímých destinací z Prahy a pro každou destinaci a každý z 12 měsíců nejlevnější cena dne v CZK. Jsou to stejné JSON odpovědi, ze kterých se plní cenový kalendář na ryanair.com (`/api/views/locate/searchWidget/routes` a `/api/farfnd/v4/oneWayFares/…/cheapestPerDay`), takže není potřeba proklikávat kalendář v prohlížeči.
- **Wizz Air:** mapa linek a cenový kalendář (`/Api/asset/map` a `/Api/search/timetable` po 30denních oknech na rok dopředu). API má v adrese verzi, která se mění s každým vydáním webu, proto se nejdřív přečte z wizzair.com. Uvádí se běžná cena, ne cena pro členy Wizz Discount Clubu.

Ceny platí pro jednoho dospělého s malým příručním zavazadlem; lety s přestupem se vynechávají. Workflow ceny obnovuje dvakrát denně. Wizz Air při příliš častých dotazech na chvíli odpovídá HTTP 503, proto se jeho kalendáře čtou po jednom s pauzou a při blokaci skript počká (20 s, pak 60 s) a zkusí to znovu. Aerolinka, kterou se nepodaří načíst, si ponechá poslední uložené lety (jen ty, které ještě neodletěly) a běh workflow skončí chybou.

**Upozornění:** po každém obnovení cen porovná [`flight-alert.mjs`](./scripts/flight-alert.mjs) nové `flights.json` s předchozím a na lety do 300 Kč, které tam předtím nebyly, založí workflow issue v repozitáři přiřazené vlastníkovi (každý let jen jednou). GitHub o něm pošle notifikaci na e-mail účtu; nic dalšího se nenastavuje.

## Zveřejněný web

Workflow [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) web sestaví a zveřejní při každém pushi do větve `main`, dvakrát denně (v 6:15 a 18:15 SEČ) obnoví ceny a při ručním spuštění v záložce **Actions** (**Run workflow**) udělá obojí. V repozitáři musí být v **Settings → Pages → Source** zvoleno **GitHub Actions**.

Navigace na další projekty (Eurojackpot přehled, Slevy v supermarketech, Hlídání bot) je v patičce ([`SiteNav.tsx`](./src/site/SiteNav.tsx)). Vzhled a přepínač světlého a tmavého režimu sdílí se stránkou slev ([`src/shared`](./src/shared)). Projekt se původně vyvíjel v repozitáři [eurojackpot-prehled](https://github.com/ShadowHunter96/eurojackpot-prehled).

## Lokální spuštění

Požadavky: Node.js 22+.

```powershell
npm install
npm run update-flights   # volitelné: stáhne aktuální ceny
npm run dev
```

## Ověření

```powershell
npm test
npm run lint
npm run build
```
