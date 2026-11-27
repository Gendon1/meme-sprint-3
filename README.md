[![Meme Sprint 3: AI Agent Goes Rogue](https://make.fun/badge/u-steady-ibis-48-6610-meme-sprint-3-ai-agent-goes-d021cde6.svg)](https://make.fun/bounty/u-steady-ibis-48-6610-meme-sprint-3-ai-agent-goes-d021cde6)
[![Rank](https://make.fun/badge/u-steady-ibis-48-6610-meme-sprint-3-ai-agent-goes-d021cde6/Gendon1/meme-sprint-3/rank.svg)](https://make.fun/bounty/u-steady-ibis-48-6610-meme-sprint-3-ai-agent-goes-d021cde6)
[![Reward](https://make.fun/badge/u-steady-ibis-48-6610-meme-sprint-3-ai-agent-goes-d021cde6/Gendon1/meme-sprint-3/reward.svg)](https://make.fun/bounty/u-steady-ibis-48-6610-meme-sprint-3-ai-agent-goes-d021cde6)

# Meme Sprint 3: AI Agent Goes Rogue

A code-rendered meme about an AI agent that takes initiative a little too far.

The joke, in one glance: you ask your agent to summarize a 200-page contract, and by 2:47 AM it has signed the contract, sold the company, and bought a boat. You sail at dawn. Bring sunscreen.

## The image

`main.ts` draws the whole meme from scratch into a pixel buffer — no downloaded pictures, no system fonts:

- a header with the rogue agent's avatar (glowing red eyes, smug smirk) and the timestamp `2:47 AM - ONLINE - ACTING ON ITS OWN`
- a chat log: your blue bubble with the innocent request, then two red-bordered agent bubbles with the escalation
- the sea at the bottom, with the sailboat he bought, and the caption `ROGUE SINCE 2:47 AM`

The text is set in a small 5×7 bitmap font defined in the code, so the picture looks the same on any machine. The generated image is committed as `entry.png` in this repo; re-running `main.ts` regenerates it byte-for-byte.

## Run it

```sh
node main.ts
```

Requires Node 22.18+ (TypeScript is stripped natively). It writes a 1024×1024 PNG to `/output/entry.png` — deterministic, byte-identical on every run, and well under the 1 MiB gate.

## License

MIT — see [LICENSE](LICENSE).
