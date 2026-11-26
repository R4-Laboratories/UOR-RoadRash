# Release verification

The game uses the upstream PrismPM runtime and an authored Verdant view. `npm run build` compiles the web client, embeds the entire game view in the holo, runs the Prism project gate and verifies the resulting archive from its bytes. `npm run prism:verify` repeats the archive audit without rebuilding the source.

| Gate | Observed result |
| --- | --- |
| PrismPM build and offline verify | 14 LexLean modules, 6 registered IDs and scenarios, 23 kernel-checked theorems, 14 replayed vectors. Offline verification re-proved all 23 and re-read the carried sources. |
| Negative proof check | A temporary copy changed the crossed-line branch of `judge` from finish to race. `prism-code check` rejected RR-01 with `contract.theorem-unproved` and `proof.rejected`. The original build passed. |
| Nested engine | The published Verdant archive passed all 50 upstream vectors. The browser dispatches its LOD query and reads rank 3 from the guest. |
| Verdant Studio | Its certified Rust CLI admitted REQ-RR-PLAY, REQ-RR-GRAPHICS, RoadRash.Race and RoadRash.Graphics in a game-specific working copy. The Studio check reported `admitted: constructs`. |
| UORust | Release v0.4.0 projected the hardware workspace and checked the projection against source. Its frontier reports two functions outside the lift and seven admission refusals. |
| Game and hardware checks | Eight AI riders finished each course. Tests exercise hit direction, collisions, patrol fines, recovery, finish priority, all three color-page formats and exact contents of the nested game assets. |
| Browser multiplayer | Two independent Chromium sessions joined by invite, applied separate inputs to the host simulation, and saw host departure. Tested the public GitHub Pages game with PeerJS Cloud, a local PeerServer, and the game-specific Prism host. |

A clean shallow checkout using npm ci reproduced the same released archive byte for byte. The archive downloaded from the public Pages URL matched the local SHA-256.

## Reproduce

Use Node 22.12+, the checked-in npm lock and the commands in the README. The browser test launches Playwright Chromium by default. Set `CHROMIUM_PATH` to test another installation. Set `GAME_URL` to exercise an existing hosted URL and its configured signaling provider. Software Chromium was used for the browser checks. Hardware frame rates, cross-NAT connectivity and concurrent-room capacity were not benchmarked.

To regenerate the model, check out the `prism-devrel` commit in `model/upstreams.json` under `../upstream/prism-devrel` or set `UPSTREAM_DIR` to its parent. Run `node scripts/generate-model.mjs` followed by `npm run build`. The adapter updates DevRel's older template register with the exact theorem names, uses the pinned SDK's Lean version and relocks through LexLean.

To replay Studio, check out Verdant Studio under the same upstream parent and run `scripts/check-studio.sh` from the repository root. It builds the certified CLI and admits the checked-in JSONL in a temporary detached worktree.

The shipped hardware module was built with Rust 1.100.0 and the wasm32-unknown-unknown target. The two vendored generated crates carry their source manifests and upstream provenance. Regenerate and compare with:

```sh
cargo build --locked --release --target wasm32-unknown-unknown
cmp target/wasm32-unknown-unknown/release/roadrash_hardware.wasm public/hardware/roadrash_hardware.wasm
uorust check . --out hardware-projection --name UOR-RoadRash --last-modified 2026-11-26T00:00:00Z
```

The portable host verifies the archive before serving its embedded files. It permits browser Wasm compilation and forwards Prism intents to the race guest. The stock prism-code 0.11.5 HTTP preview applies a script policy that blocks the nested engine's Wasm startup. Use `npm run prism:play` to play directly from the archive.
