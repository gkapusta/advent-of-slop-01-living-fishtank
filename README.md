# Perfectly Normal Fishtank

Day 1 of [Advent of AI Slop](https://advent-of-slop.quesma.com): "Living fishtank".

Live: https://gkapusta.github.io/advent-of-slop-01-living-fishtank/

![The fish playing poker](public/preview.png)

A fishtank with eight fish. They behave normally at all times, as long as you keep watching.

## How it works

The fish treat your cursor as your eyes.

- Move the cursor and they swim around and look at it.
- Hold it still for about four seconds, or move it out of the window, and one fish swims up to check.
- If nothing moves, they start their real lives: a rave, a poker game, a TV evening, a standup, an escape attempt.
- Move the cursor again and they scramble back to being fish. Some evidence is left behind.

On a phone, tapping the glass counts as watching.

Switching to another tab also counts as looking away. The tab title shows what they are doing. When you come back
you catch them for a moment, and the snail files an incident report.

Sound is off by default. The button is in the bottom right corner.

## Development

Vite and TypeScript, no runtime dependencies. Everything is drawn on one canvas.

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```

`?peek=rave` (or `poker`, `tv`, `standup`, `escape`) holds one scene still, for screenshots.

Every push to `main` publishes the page on GitHub Pages. Details for agents: [AGENTS.md](AGENTS.md).
