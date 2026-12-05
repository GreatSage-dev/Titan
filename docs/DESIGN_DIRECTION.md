# Titan Design Direction (Extracted from Pinterest Reference)

- **Reference Source:** `pin_ref.jpg` (Fintech Cobalt-Sky Atmospheric Hero + Pure Gallery White Workbench)
- **Physical-World Metaphor:** Swiss Private-Bank Circuit-Breaker Switchboard & Precision Settlement Ledger
- **Color Palette (92% Neutral Chrome + Cobalt Accent):**
  - `--sky-deep: #1E346C` -> `--sky-mid: #4B65A3` -> `--sky-mist: #DCE5F8` -> `--ground: #FFFFFF`
  - `--surface-subtle: #F7F9FC`, `--hairline: #E4EAF3`
  - `--ink-primary: #0F172A`, `--ink-secondary: #475569`
  - `--signal-green: #0F766E` (Verified Router Active / Settled), `--signal-red: #B91C1C` (Rogue Spender Quarantined)
- **Typography (2 Families Max):**
  - UI & Display: `Plus Jakarta Sans` (`-0.03em` display tracking, `>= 13px` everywhere, `tabular-nums` on all metrics)
  - On-Chain Proofs Only: `JetBrains Mono` (tx hashes, contract addresses, MLP fixed-point outputs)
- **Layout & Anti-Slop Contract:**
  - Floating white pill navbar inside atmospheric cobalt hero (`1` primary filled CTA button per view)
  - Segmented pill tab controller below hero (`Live Replay`, `On-Chain MLP`, `Live Proofs`)
  - Zero decorative eyebrow kickers, zero fake terminal macOS dots, zero nested card-in-card soup, zero em-dashes
