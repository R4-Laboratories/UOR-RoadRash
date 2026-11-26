# UOR-RoadRash

[Play UOR-RoadRash on GitHub Pages](https://r4-laboratories.github.io/UOR-RoadRash/) · [Download the game prism](https://r4-laboratories.github.io/UOR-RoadRash/app.holo)

[Download the standalone web edition](https://r4-laboratories.github.io/UOR-RoadRash/downloads/v1.0.0/UOR-RoadRash-web.zip) · [Release checksums](downloads/v1.0.0/SHA256SUMS)

An original eight-rider motorcycle combat racer inspired by the playstyle of Road Rash 3. Ride Saltline Pass, Breaker Coast or Blackpine Run, dodge two-way traffic, hit a rival alongside your bike, use nitro on the straights and escape a motorcycle patrol. Wipeouts cost time. A nearby patrol adds a fine. Finishing earns persistent local credits toward two faster bikes.

## Race with friends

Choose **Multiplayer**, enter a rider name, select a course and click **Create room**. Send **Copy invite** to friends or share the seven-character code. Guests click **Join room**. The host selects **Start race** when everyone is ready. Up to eight people share the grid with AI filling the remaining seats. The host's worker owns time, collisions, patrols and placings. Guests send controls and interpolate the resulting snapshots. Keep the host tab open throughout the race.

GitHub Pages serves static files. PeerJS Cloud provides rendezvous and WebRTC data channels carry the race. Both ends can enter their own TURN relay details under **Connection settings** for networks that restrict direct connections. Relay credentials stay in that tab. A custom PeerServer can be selected with a `signal` URL query parameter. The included Prism host runs its own PeerServer.

| Control | Action |
| --- | --- |
| W / ↑, S / ↓ | Throttle, brake |
| A / ←, D / → | Steer |
| J, K | Strike left, right |
| Space + throttle | Nitro |
| Escape | Race menu. Solo pauses, multiplayer continues. |

Touch controls appear on coarse-pointer devices. WebGL 2 and WebAssembly are required. WebRTC and an HTTPS or localhost origin are needed for browser multiplayer.

## Run and build

Use Node 22.12 or newer. The game archive and Pages client are checked in.

```sh
npm ci
npm run dev           # Vite development server
npm run prism:play    # verify app.holo, then serve the game inside it at localhost:4180
npm test
npx playwright install chromium
npm run test:browser  # two Chromium sessions, WebRTC, separate rider inputs
npm run build         # bundle, build the portable game, reprove it and update Pages
python3 scripts/package.py  # reproduce the versioned static download
```

The static distribution is in `dist/` after a build. This repository also publishes directly from the root of `main` using GitHub Pages. The root entry loads the checked-in `site/` bundle. Commit the root entry, `app.holo`, and regenerated `site/` together. The game host accepts `HOST` and `PORT` and can serve a supplied archive with `npm run prism:play -- path/to/game.holo`. Place an HTTPS proxy in front of an internet-facing host.

## Inside the Prism

The release is a PrismPM Holo v6 with an authored game view. It carries the actual Verdant Engine prism, the Verdant WebGL 2 renderer, a race authority worker, virtual graphics hardware, original game meshes and cover art. On boot the engine guest selects the scene LOD profile. The race guest resolves the four possible finish-line and bike-integrity observations. The host uses those decisions during simulation. In the portable host the game invokes its own guest over the Prism intent interface. The static Pages build opens the same archive locally.

The graphics bridge runs vTensor's layout kernel to size packed color/material planes and vRAM's representation kernel to choose fill, indexed or literal pages. The renderer receives the reconstructed vertex stream for the road, scenery, riders and traffic. Verdant supplies the perspective camera matrices, material shading, shadow maps, atmospheric fog and render targets. WebGL executes on the device's graphics implementation.

| Source | Use |
| --- | --- |
| [Verdant Studio](https://github.com/afflom/verdant-studio) | Certified Studio CLI admits the game requirements and constructs, then checks their citations. [Studio input](studio/race.jsonl) |
| [Verdant Engine](https://github.com/afflom/verdant-engine) | Nested engine archive and upstream scene renderer. [Renderer](src/verdant/scene-renderer.mjs) |
| [vTensor](https://github.com/afflom/vTensor) and [vRAM](https://github.com/afflom/vRAM) | Pinned upstream generated kernels compiled into the graphics bridge. [Rust bridge](hardware/src/lib.rs) |
| [Prism DevRel](https://github.com/afflom/prism-devrel) | Generates the race model, facets, properties and examples. [Source prompt](model/race.prompt.json) |
| [LexLean](https://github.com/UOR-Foundation/LexLean) and [PrismPM](https://github.com/UOR-Foundation/PrismPM) | Locked model, kernel proofs, guest, Holo packaging and verification through prism-code. [Conformance](prism/CONFORMANCE.md) |
| [UORust](https://github.com/afflom/UORust) | Checked source-derived projection of the Rust graphics bridge. [Open frontier](hardware-projection/frontier.toml) |

[Upstream revisions](model/upstreams.json) · [Verification and regeneration](VERIFICATION.md) · [Notices](THIRD_PARTY_NOTICES.md)

The formal result covers the race decision model and its declared facets. Rendering, networking, progression and continuous physics have executable checks. Career credits and purchases are stored on the device. This release offers invitation rooms and single races across three original routes. The characters, bikes, courses, cover and audio were created for this project. Road Rash is referenced for its influence. This is an independent game.
