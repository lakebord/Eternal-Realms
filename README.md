# Eternal Realms

An AI-powered text RPG. Pick any genre (or several), build a character and a world, and play with an AI Game Master that runs everything except your character. You type whatever you want to do; there are no dialogue trees.

**Live:** https://eternal-realms-26r.pages.dev · **Test:** https://next.eternal-realms-26r.pages.dev

## What's in it

- **Main menu:** New Campaign, Continue, Load, Custom World Creator, Campaign Library, Character Archives and Settings.
- **20 genres** that can be combined: Classic and Dark Fantasy, Isekai, VRMMORPG, Modern World, Modern Awakening, Cultivation, Zombie Apocalypse, Medieval Survival, Cyberpunk, Science Fiction, Superhero, Kingdom Building, Academy Life, Crime Underworld, Horror, Historical, Economic Simulator, Post-Apocalyptic and a Custom Universe. Each one sets its own mechanics (levels, cultivation realms or realistic growth; supernatural or grounded), currency and visual theme.
- **Seven play modes:** Balanced, Power Fantasy, Hardcore, Realistic, Story, God Mode and Custom.
- **Character creation:**
  - Every field is free text.
  - You can create your own abilities and mark any of them secret.
  - You can give your character a public identity that differs from the truth.
  - Stats can be renamed or edited.
  - You can upload a portrait.
- **Two AIs per turn:**
  - The **Game Master** decides what happens, keeps the records (state changes) and outlines the scene.
  - The **Narrator** writes that outline as prose. Every line is tagged as narration or as dialogue with a named speaker, so the story shows exactly who says what, each speaker with their own colour.
  - The Narrator streams as it writes. You can choose its model and effort separately in Settings, and **↻ Retell** rewrites the latest scene without changing what happened.
- **Player control:** the Game Master's instructions forbid it from writing your dialogue, actions, thoughts or choices. It only resolves what you attempt and then waits for you.
- **Living world:**
  - NPCs have their own personalities, goals, memories, secrets and nine relationship dimensions.
  - NPCs only know what they have witnessed or been told about you.
  - Factions keep a standing with you.
  - A world simulation runs off-screen as in-game time passes.
- **VRMMORPG:** simulated players (always labelled as simulated) with Global, Trade, Guild and Whisper chat, plus rankings.
- **Structured memory:**
  - Every state change the AI makes (items, money, stats, NPCs, quests, factions, time, lore) arrives as a validated operation.
  - Impossible changes are rejected, for example spending money you don't have, removing items you don't hold, or reviving the dead without a reason.
  - Rejected changes are logged under World → Continuity.
  - Each turn the AI receives the full campaign state, a rolling summary and only the recent transcript. It never relies on remembering the chat.
- **Commands:**
  - Out of character: `(text in parentheses)` gives an instruction to the GM.
  - Panels: `/status`, `/inventory`, `/skills`, `/quests`, `/map`, `/relationships`, `/factions`, `/world`, `/timeline` and `/chat`.
  - Saves: `/save`, `/load`, `/export`.
  - Story control: `/retcon` undoes the last turn; `/retcon <correction>` fixes continuity. `/pause` and `/resume` let you talk to the GM out of character.
  - Other: `/photo` and `/help`.
- **Saves:**
  - Autosave after every turn, plus rolling autosave slots and named manual saves.
  - 30 turns of undo.
  - Branch a campaign from any point.
  - Reset to the start.
  - Export and import campaigns as portable `.erc.json` files.
  - Everything is stored in the browser (IndexedDB), and each campaign is fully independent.
- **Demo Mode:** when no AI is connected, the game says so clearly and uses a small template narrator, so the interface still works. Demo Mode doesn't pretend to understand what you type.
- **Artwork:** painted title art and 20 painted backdrops, one per visual theme (`site/img`). They appear behind the story in game, on the genre cards and on campaign banners. Genre emblems, icons and a drawn fallback landscape are made in code (SVG and canvas), so the game still looks right if an image fails to load.
- **Illustrations:** no image-generation service is wired in yet. `/photo` says so honestly and lets you upload a portrait instead.

## Layout

```
site/            game client (static: HTML, CSS, ES modules)
  js/app.js      menus, campaign wizard, world creator, library, archives, settings
  js/game.js     gameplay screen, turn loop, panels, commands, saves
  js/gm.js       AI client: streaming, partial narration, error handling
  js/context.js  builds the Game Master's memory from campaign state
  js/rules.js    validates and applies state changes (inventory, economy, NPCs…)
  js/state.js    campaign data model
  js/store.js    IndexedDB storage
  js/genres.js   genres, modes and mechanics
  js/demo.js     offline Demo Mode narrator
  js/art.js      artwork drawn in code: landscapes, genre emblems, icons, embers
functions/       Cloudflare Pages Functions (backend)
  api/gm.js      POST /api/gm: Game Master, Narrator, world simulation, summaries (Claude, structured outputs, streamed NDJSON)
  api/status.js  GET /api/status: whether an AI provider is configured
  _lib/          Game Master prompts and JSON schemas
tests/           engine unit tests (npm test)
```

## Connecting the AI

The API key stays on the server and is never sent to the browser.

1. Get an Anthropic API key from console.anthropic.com.
2. Add it as a secret named `ANTHROPIC_API_KEY` in one of two places:
   - **Repository secret (easiest):** GitHub → Settings → Secrets and variables → Actions → New repository secret. The next deploy of `main` copies it into Cloudflare.
   - **Directly in Cloudflare:** Workers & Pages → eternal-realms → Settings → Variables and Secrets. Add it for Production, and also for Preview if you want the test site to have it.

Optional server settings:

| Variable | Effect |
|---|---|
| `ACCESS_CODE` | Players must enter this code in Settings before the server will call the AI. Recommended, because otherwise anyone with the link can spend your credits. |
| `GM_MODEL` | Default model: `claude-opus-5-5` (default), `claude-sonnet-5-5` or `claude-haiku-5-5`. |
| `ALLOW_USER_KEYS` | Set it to `false` to stop players from using their own key. |

If the server has no key, a player can enter their own Anthropic key in Settings. It is stored only in their browser, and the server forwards it without storing it.

## Development

```
npm install
npm test                      # engine unit tests
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .dev.vars
npm run dev                   # wrangler pages dev on http://localhost:8788
```

Pushing to `next` deploys the test site, and pushing to `main` deploys the live site.
