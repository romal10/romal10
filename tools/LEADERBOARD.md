# Worldwide records: how to switch them on

The arcade keeps every game in the player's own browser. A **worldwide** board needs one small online service, because a web page alone cannot share data between strangers.

1. Create a free Cloudflare account and open **Workers & Pages → Create → Worker**. Paste in `tools/leaderboard-worker.js` and deploy it.
2. Open **Workers & Pages → KV → Create a namespace** (any name), then in the Worker's **Settings → Bindings** add a KV binding named **BOARD**.
3. Copy the Worker's address (for example `https://arcade-board.yourname.workers.dev`) into `arcade/config.js` as `leaderboard`, then commit.
4. Players tick **Share my results worldwide** in the Records window. Nothing is sent unless they do.

What is sent: the player's name, the game, the level and win/loss/draw, and a random game id. No picture, no address.
Results are self-reported; a win is counted as **verified** only when both players of an online game report matching results.
