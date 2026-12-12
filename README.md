# RetireEarly — encrypted research site

This branch is published automatically by the RetireEarly Raspberry Pi through a dedicated deploy key scoped to this repository. Do not edit it by hand: every publication replaces the branch with a single new commit, and a manual change makes the next publication stop with `publication_conflict` until the owner reviews it.

- `index.html`, `app.js`, `style.css`: static site, no third-party requests, strict Content Security Policy.
- `snapshot.enc.json`: research data as AES-256-GCM ciphertext of gzip-compressed JSON. The viewing key is never published; the page decrypts locally in the browser.
- `status.json`: publication and scan times, states and counts. No tickers, prices, keys or chat ids.
- `skills.json`: the measured state of the 74 pinned source tools. A tool is marked active only with fresh run evidence.
- Candidate messages link to `#stock=SYMBOL`. Stock details and the candle chart
  are available after decryption. `#paper-portfolio` shows the existing server
  portfolio, cash and history. Buy/sell links open an owner-only Telegram preview;
  an explicit confirmation is required. Fills use the existing future-session
  IEX-open simulation, with its existing risk and daily limits. No site API writes
  and no real orders; the encrypted snapshot refreshes automatically.

Paper trading research only. Not investment advice.
