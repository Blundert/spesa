<div align="center">
  <img src="public/favicon.svg" width="72" alt="Spesa">
  <h1>Spesa</h1>
  <p>
    Gestisci la spesa settimanale con i buoni pasto — tutto in locale, senza account.
  </p>

  ![Version](https://img.shields.io/badge/version-1.4.10-2A2A2C?style=flat-square)
  ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
  ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
  ![Tailwind CSS](https://img.shields.io/badge/Tailwind-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

  **[→ Apri l'app](https://spesa.matteogranzotto.com)**

  🇮🇹 Italiano · [🇬🇧 English](README.en.md)
</div>

---

<div align="center">
  <table>
    <tr>
      <td align="center"><img src="docs/screenshots/lista.png" width="180" alt="Lista"></td>
      <td align="center"><img src="docs/screenshots/pasti.png" width="180" alt="Pasti"></td>
      <td align="center"><img src="docs/screenshots/riepilogo.png" width="180" alt="Riepilogo settimana"></td>
      <td align="center"><img src="docs/screenshots/statistiche.png" width="180" alt="Statistiche"></td>
    </tr>
    <tr>
      <td align="center"><sub>Lista</sub></td>
      <td align="center"><sub>Pasti</sub></td>
      <td align="center"><sub>Riepilogo settimana</sub></td>
      <td align="center"><sub>Statistiche</sub></td>
    </tr>
  </table>
</div>

<div align="center">
  <table>
    <tr>
      <td align="center"><img src="docs/screenshots/desktop-dashboard.png" width="420" alt="Dashboard desktop"></td>
      <td align="center"><img src="docs/screenshots/desktop-statistiche.png" width="420" alt="Statistiche desktop"></td>
    </tr>
    <tr>
      <td align="center"><sub>Desktop · Dashboard</sub></td>
      <td align="center"><sub>Desktop · Statistiche avanzate</sub></td>
    </tr>
  </table>
</div>

---

## Il Progetto

Spesa è un progetto personale che ho costruito per me stesso e poi reso open source.
Gestisce la spesa settimanale tenendo conto dei buoni pasto: tiene traccia di quanto spendo,
quanti buoni uso e quanto pago di tasca mia. Tutto viene salvato in locale sul telefono,
senza account né server. È installabile come app nativa su iOS, Android e desktop.

## Funzionalità

- 🛒 Più liste della spesa tematiche, ognuna col suo supermercato, con stepper quantità e autocompletamento
- 💶 Budget buoni pasto settimanale
- 📊 Statistiche: andamento settimanale, top articoli, ripartizione per categoria
- 📈 Indicatore variazione prezzo rispetto all'ultima volta
- 🧮 Tastierino prezzi con modalità calcolatrice (+ − × ÷, parentesi, %)
- ✨ Carica la tua "spesa solita" in un tap
- 🗓️ Pianificatore pasti settimanale
- 🏪 Supermercati con tessera fedeltà
- 🔄 Backup opzionale su GitHub (JSON in repo privata), con cronologia, ripristino, unione guidata e branch
- 👥 Liste condivise con altre persone (partner o estranei), aggiornate dal vivo tramite un repo GitHub privato dedicato, senza server
- 🖥️ Interfaccia desktop dedicata (da 768 px): menu laterale compattabile, tabelle ordinabili, grafici a colori; il passaggio da/verso mobile è immediato
- 📱 PWA installabile — iOS · Android · Desktop
- 🎨 Temi selezionabili: Chiaro, Scuro, Salvia, Oceano, Notte blu, Contrasto alto, o in automatico col sistema
- 🌍 Italiano · English

## Stack

Vite · React · TypeScript · TanStack Router · TanStack Query · Dexie (IndexedDB) · Tailwind CSS · Vaul · Sonner

## Getting Started

```bash
git clone https://github.com/Blundert/spesa.git
cd spesa
npm install
npm run dev
```

App single-user: i dati vivono nell'IndexedDB del browser, nessuna variabile d'ambiente richiesta.

## License

MIT — vedi [LICENSE](LICENSE).
