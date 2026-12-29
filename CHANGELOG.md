# Changelog

All notable changes to this project are documented in this file.

## [0.5.9](https://github.com/moritzwilksch/diffle/compare/v0.5.8...v0.5.9) - 2026-12-29

### Features

- _(settings)_ Add a code size setting ([#535](https://github.com/moritzwilksch/diffle/pull/535))

### Bug fixes

- _(comments)_ Let an edit be emptied and stop hovered tour cards flickering ([#537](https://github.com/moritzwilksch/diffle/pull/537))

## [0.5.8](https://github.com/moritzwilksch/diffle/compare/v0.5.7...v0.5.8) - 2026-12-29

### Features

- _(header)_ Show whether each sidebar is open in its icon ([#531](https://github.com/moritzwilksch/diffle/pull/531))

### Bug fixes

- _(tree)_ Drop the zoom ellipsis workarounds now that @pierre/trees ellipsizes natively ([#528](https://github.com/moritzwilksch/diffle/pull/528))

### Build and CI

- Check PR titles without pull_request_target ([#533](https://github.com/moritzwilksch/diffle/pull/533))
- _(release)_ Open the release pull request as a draft ([#525](https://github.com/moritzwilksch/diffle/pull/525))

## [0.5.7](https://github.com/moritzwilksch/diffle/compare/v0.5.6...v0.5.7) - 2026-12-18

### Bug fixes

- _(tree)_ Follow the file in view while scrolling ([#512](https://github.com/moritzwilksch/diffle/pull/512))

## [0.5.6](https://github.com/moritzwilksch/diffle/compare/v0.5.5...v0.5.6) - 2026-12-10

### Features

- _(tour)_ Return to the diff from a tree pick or `D` ([#524](https://github.com/moritzwilksch/diffle/pull/524))

### Bug fixes

- _(ci)_ Title releases with their tag ([#515](https://github.com/moritzwilksch/diffle/pull/515))

### Performance

- Speed up Viewed clicks and stop blaming every file ahead ([#522](https://github.com/moritzwilksch/diffle/pull/522))

### Other

- _(deps)_ Bump the cargo group with 8 updates ([#519](https://github.com/moritzwilksch/diffle/pull/519))
- _(deps)_ Update flake.lock ([#521](https://github.com/moritzwilksch/diffle/pull/521))
- _(deps)_ Update pixi lock file ([#520](https://github.com/moritzwilksch/diffle/pull/520))
- _(deps)_ Bump amannn/action-semantic-pull-request ([#517](https://github.com/moritzwilksch/diffle/pull/517))
- _(deps)_ Bump the npm group with 12 updates ([#518](https://github.com/moritzwilksch/diffle/pull/518))

## [0.5.5](https://github.com/moritzwilksch/diffle/compare/v0.5.4...v0.5.5) - 2026-12-01

### Features

- _(tour)_ Open a newly pushed tour in the client ([#494](https://github.com/moritzwilksch/diffle/pull/494))
- _(tour)_ Put language-server actions on diff excerpts ([#504](https://github.com/moritzwilksch/diffle/pull/504))
- _(lsp)_ Serve Helm chart templates with helm-ls ([#480](https://github.com/moritzwilksch/diffle/pull/480))
- _(cli)_ Add --viewport to start narrow or wide ([#509](https://github.com/moritzwilksch/diffle/pull/509))

### Bug fixes

- _(store)_ Show a config change before the server has it on disk ([#500](https://github.com/moritzwilksch/diffle/pull/500))
- _(tour)_ Drop the section counter beside the contents ([#501](https://github.com/moritzwilksch/diffle/pull/501))
- _(tour)_ Keep the section read at the top current at the bottom ([#502](https://github.com/moritzwilksch/diffle/pull/502))
- _(comments)_ Copy the tour checklist from the tour view only ([#503](https://github.com/moritzwilksch/diffle/pull/503))

### Documentation

- _(readme)_ Add crates.io and Homebrew badges, drop the platforms badge ([#491](https://github.com/moritzwilksch/diffle/pull/491))

### Build and CI

- Update flake.lock monthly alongside pixi.lock ([#497](https://github.com/moritzwilksch/diffle/pull/497))

### Other

- _(deps)_ Update npm, pixi and GitHub Actions dependencies ([#493](https://github.com/moritzwilksch/diffle/pull/493))
- _(deps)_ Update pixi lock file ([#498](https://github.com/moritzwilksch/diffle/pull/498))
- _(deps)_ Update flake.lock ([#499](https://github.com/moritzwilksch/diffle/pull/499))

## [0.5.4](https://github.com/moritzwilksch/diffle/compare/v0.5.3...v0.5.4) - 2026-11-17

### Features

- _(mode-picker)_ Default the two-refs target to the worktree ([#476](https://github.com/moritzwilksch/diffle/pull/476))
- _(tour)_ Open the symbol menu from a tour's symbol chip ([#483](https://github.com/moritzwilksch/diffle/pull/483))
- _(tour)_ Add versus, morph and term blocks, one palette per diagram ([#486](https://github.com/moritzwilksch/diffle/pull/486))
- _(tour)_ Refuse code from the review in a diffle-row ([#488](https://github.com/moritzwilksch/diffle/pull/488))
- _(lsp)_ Serve Dockerfiles with docker-langserver ([#479](https://github.com/moritzwilksch/diffle/pull/479))
- _(tour)_ Read an exported tour on a phone ([#489](https://github.com/moritzwilksch/diffle/pull/489))

### Bug fixes

- _(tour)_ Keep nested Comment buttons reachable and let code selections comment on their block ([#482](https://github.com/moritzwilksch/diffle/pull/482))
- _(tour)_ Mark a thread's words in amber, apart from the blue accent ([#484](https://github.com/moritzwilksch/diffle/pull/484))
- _(cli)_ Say a second run is refused per repository ([#485](https://github.com/moritzwilksch/diffle/pull/485))
- _(client)_ Let a dialog taller than the viewport scroll ([#478](https://github.com/moritzwilksch/diffle/pull/478))

### Testing

- _(e2e)_ Wait for the settled occurrence tint after w ([#487](https://github.com/moritzwilksch/diffle/pull/487))

### Build and CI

- Improve CI times ([#475](https://github.com/moritzwilksch/diffle/pull/475))

## [0.5.3](https://github.com/moritzwilksch/diffle/compare/v0.5.2...v0.5.3) - 2026-11-13

### Bug fixes

- _(tour)_ Show the GitHub mark in the exported tour header ([#468](https://github.com/moritzwilksch/diffle/pull/468))
- _(tour)_ Stop a taken step pulling an exported tour's scroll back ([#472](https://github.com/moritzwilksch/diffle/pull/472))
- _(tour)_ Download an exported tour under a short name ([#473](https://github.com/moritzwilksch/diffle/pull/473))

### Refactors

- _(tour)_ Derive an element's line range in one place, `rangeOf` ([#474](https://github.com/moritzwilksch/diffle/pull/474))

### Documentation

- _(skill)_ Tighten the diffle skill, keep replies short ([#470](https://github.com/moritzwilksch/diffle/pull/470))
- Show agent replies to review comments in the README and the review take ([#471](https://github.com/moritzwilksch/diffle/pull/471))

## [0.5.2](https://github.com/moritzwilksch/diffle/compare/v0.5.1...v0.5.2) - 2026-11-13

### Features

- _(cli)_ Answer a thread with `diffle comments reply` ([#458](https://github.com/moritzwilksch/diffle/pull/458))
- _(tour)_ Push a tour, comment on it, step through it and export it ([#459](https://github.com/moritzwilksch/diffle/pull/459))

### Bug fixes

- _(review)_ Show inline blame on wrapped lines and keep only current blames ([#467](https://github.com/moritzwilksch/diffle/pull/467))

### Documentation

- _(readme)_ Show the tour, with a recorded take of one ([#466](https://github.com/moritzwilksch/diffle/pull/466))

## [0.5.1](https://github.com/moritzwilksch/diffle/compare/v0.5.0...v0.5.1) - 2026-11-12

### Features

- _(lsp)_ Serve TypeScript 7 through tsc --lsp ([#451](https://github.com/moritzwilksch/diffle/pull/451))
- Close the tab when the server shuts down cleanly ([#455](https://github.com/moritzwilksch/diffle/pull/455))
- Show the cursor line's git blame at the end of the line ([#452](https://github.com/moritzwilksch/diffle/pull/452))
- Show git blame beside every line number, toggled with gb ([#453](https://github.com/moritzwilksch/diffle/pull/453))

### Bug fixes

- _(review)_ Hold the viewport when the blame gutter toggles ([#456](https://github.com/moritzwilksch/diffle/pull/456))

### Performance

- Embed the client gzipped, share its grammars with the workers, link with fat LTO ([#449](https://github.com/moritzwilksch/diffle/pull/449))

## [0.5.0](https://github.com/moritzwilksch/diffle/compare/v0.4.0...v0.5.0) - 2026-11-10

### Features

- _(cli)_ [**breaking**] Run one diffle per worktree, announced in `server.json` ([#437](https://github.com/moritzwilksch/diffle/pull/437))
- _(comments)_ Mark messages written by an agent ([#440](https://github.com/moritzwilksch/diffle/pull/440))
- _(cli)_ [**breaking**] Add `diffle comments list`, reaching the run through its announcement ([#439](https://github.com/moritzwilksch/diffle/pull/439))
- _(comments)_ Log comment activity and long-poll it ([#438](https://github.com/moritzwilksch/diffle/pull/438))
- _(graph)_ Strip a group's shared folder from its file boxes ([#444](https://github.com/moritzwilksch/diffle/pull/444))
- _(server)_ Highlight a file's side as syntax tokens ([#443](https://github.com/moritzwilksch/diffle/pull/443))
- Name diffle in its user agent, update npm and Rust dependencies ([#447](https://github.com/moritzwilksch/diffle/pull/447))

### Bug fixes

- _(client)_ Undo typing in runs, not per character ([#441](https://github.com/moritzwilksch/diffle/pull/441))

### Refactors

- _(git)_ [**breaking**] Run all Git access in-process through gix ([#365](https://github.com/moritzwilksch/diffle/pull/365))

### Testing

- _(model)_ Pin relativeTime's locale to English ([#445](https://github.com/moritzwilksch/diffle/pull/445))
- _(e2e)_ Centre the permalink's Copy link before clicking it ([#448](https://github.com/moritzwilksch/diffle/pull/448))

### Build and CI

- _(rust)_ Deny warnings on every platform, gate POSIX-only CLI tests as a unit ([#446](https://github.com/moritzwilksch/diffle/pull/446))

### Other

- _(github)_ Add pull request template ([#414](https://github.com/moritzwilksch/diffle/pull/414))
- Add hestia nix cache ([#434](https://github.com/moritzwilksch/diffle/pull/434))

## [0.4.0](https://github.com/moritzwilksch/diffle/compare/v0.3.6...v0.4.0) - 2026-11-06

### Features

- _(server)_ Add a version endpoint for other clients ([#431](https://github.com/moritzwilksch/diffle/pull/431))
- _(client)_ Add a text size setting ([#433](https://github.com/moritzwilksch/diffle/pull/433))
- [**breaking**] Check out the reviewed revision so language servers see it ([#421](https://github.com/moritzwilksch/diffle/pull/421))
- _(cli)_ [**breaking**] Compare a lone revision against the worktree, as git diff does ([#435](https://github.com/moritzwilksch/diffle/pull/435))

### Other

- _(dev)_ Add git-cliff for all platforms ([#423](https://github.com/moritzwilksch/diffle/pull/423))

## [0.3.6](https://github.com/moritzwilksch/diffle/compare/v0.3.5...v0.3.6) - 2026-11-01

### Features

- _(cli)_ Serve on a Unix socket with --socket ([#430](https://github.com/moritzwilksch/diffle/pull/430))

### Bug fixes

- _(tree)_ Denser file tree ([#424](https://github.com/moritzwilksch/diffle/pull/424))

### Other

- _(deps)_ Update pixi lock file ([#426](https://github.com/moritzwilksch/diffle/pull/426))
- _(deps)_ Bump actions/upload-artifact from 7.0.1 to 7.0.2 in the gh-actions group ([#427](https://github.com/moritzwilksch/diffle/pull/427))
- _(deps)_ Bump the npm group with 8 updates ([#429](https://github.com/moritzwilksch/diffle/pull/429))
- _(deps)_ Bump the cargo group with 3 updates ([#428](https://github.com/moritzwilksch/diffle/pull/428))

## [0.3.5](https://github.com/moritzwilksch/diffle/compare/v0.3.4...v0.3.5) - 2026-10-29

### Bug fixes

- _(client)_ Load the review before the websocket opens ([#419](https://github.com/moritzwilksch/diffle/pull/419))

### Refactors

- _(view)_ Move diff and graph views behind interface ([#411](https://github.com/moritzwilksch/diffle/pull/411))

### Documentation

- _(readme)_ Add Homebrew install ([#409](https://github.com/moritzwilksch/diffle/pull/409))

## [0.3.4](https://github.com/moritzwilksch/diffle/compare/v0.3.3...v0.3.4) - 2026-10-24

### Features

- _(lsp)_ Navigate on from files outside the repository ([#396](https://github.com/moritzwilksch/diffle/pull/396))
- Copy a GitHub permalink to the selected lines ([#395](https://github.com/moritzwilksch/diffle/pull/395))
- Show the diff as a graph of changed symbols from the language servers ([#402](https://github.com/moritzwilksch/diffle/pull/402))

### Bug fixes

- _(client)_ Keep tree viewed marks in one column, hide counts together ([#397](https://github.com/moritzwilksch/diffle/pull/397))

### Documentation

- Open diffle from lazygit ([#398](https://github.com/moritzwilksch/diffle/pull/398))

### Other

- _(dev)_ Install rust-src so lsp works better on rust files ([#400](https://github.com/moritzwilksch/diffle/pull/400))

## [0.3.3](https://github.com/moritzwilksch/diffle/compare/v0.3.2...v0.3.3) - 2026-10-23

### Bug fixes

- _(client)_ Let j / k walk context expanded from a hunk separator ([#391](https://github.com/moritzwilksch/diffle/pull/391))

### Build and CI

- _(crate)_ Publish diffle to crates.io ([#390](https://github.com/moritzwilksch/diffle/pull/390))

### Other

- Add 7 day dependency cooldown ([#393](https://github.com/moritzwilksch/diffle/pull/393))

## [0.3.2](https://github.com/moritzwilksch/diffle/compare/v0.3.1...v0.3.2) - 2026-10-22

### Features

- _(videos)_ Show hover, references, a jump in the `review` scene ([#376](https://github.com/moritzwilksch/diffle/pull/376))
- _(client)_ Highlight code with @pierre/highlights ([#382](https://github.com/moritzwilksch/diffle/pull/382))
- _(cli)_ Print the version when starting ([#384](https://github.com/moritzwilksch/diffle/pull/384))

### Bug fixes

- _(cli)_ Print the real version at startup ([#388](https://github.com/moritzwilksch/diffle/pull/388))
- _(client)_ Keep the cursor when Escape cancels a comment ([#387](https://github.com/moritzwilksch/diffle/pull/387))

### Refactors

- _(github)_ Talk to GitHub through octocrab ([#364](https://github.com/moritzwilksch/diffle/pull/364))

### Build and CI

- Update pixi lock file monthly, add dependabot ([#366](https://github.com/moritzwilksch/diffle/pull/366))
- _(release)_ Install git-cliff through pixi ([#378](https://github.com/moritzwilksch/diffle/pull/378))
- _(ts)_ Make tsserver resolve the @/ alias ([#383](https://github.com/moritzwilksch/diffle/pull/383))
- Add a pixi-build package definition ([#386](https://github.com/moritzwilksch/diffle/pull/386))

### Other

- _(deps)_ Bump the gh-actions group with 4 updates ([#367](https://github.com/moritzwilksch/diffle/pull/367))
- _(deps)_ Bump the cargo group with 6 updates ([#370](https://github.com/moritzwilksch/diffle/pull/370))
- _(deps)_ Bump the npm group with 20 updates ([#369](https://github.com/moritzwilksch/diffle/pull/369))

## [0.3.1](https://github.com/moritzwilksch/diffle/compare/v0.3.0...v0.3.1) - 2026-10-22

### Bug fixes

- _(ci)_ Include Windows binaries in release ([#361](https://github.com/moritzwilksch/diffle/pull/361))
- _(ci)_ Make binary executable in npm package ([#363](https://github.com/moritzwilksch/diffle/pull/363))

## [0.3.0](https://github.com/moritzwilksch/diffle/compare/v0.2.10...v0.3.0) - 2026-10-22

### Features

- [**breaking**] Rewrite the Node server in Rust ([#355](https://github.com/moritzwilksch/diffle/pull/355))

### Bug fixes

- _(ci)_ Publish npm packages from a local path ([#360](https://github.com/moritzwilksch/diffle/pull/360))

### Other

- _(dev)_ Add build-debug task ([#359](https://github.com/moritzwilksch/diffle/pull/359))

## [0.2.10](https://github.com/moritzwilksch/diffle/compare/v0.2.9...v0.2.10) - 2026-10-20

### Features

- _(github)_ Route GitHub requests through the environment's proxy ([#350](https://github.com/moritzwilksch/diffle/pull/350))

### Bug fixes

- _(tree)_ Drive long-name scrolling from `zw` ([#352](https://github.com/moritzwilksch/diffle/pull/352))
- _(tree)_ Various horizontal scrolling fixes ([#353](https://github.com/moritzwilksch/diffle/pull/353))

### Other

- Re-record the demo videos ([#348](https://github.com/moritzwilksch/diffle/pull/348))

## [0.2.9](https://github.com/moritzwilksch/diffle/compare/v0.2.8...v0.2.9) - 2026-10-19

### Features

- _(github)_ Support GitHub Enterprise hosts ([#346](https://github.com/moritzwilksch/diffle/pull/346))

## [0.2.8](https://github.com/moritzwilksch/diffle/compare/v0.2.7...v0.2.8) - 2026-10-19

### Features

- _(client)_ Warn when the diffle server is gone ([#337](https://github.com/moritzwilksch/diffle/pull/337))
- _(review)_ Always show spaces and tabs as dots and arrows ([#339](https://github.com/moritzwilksch/diffle/pull/339))

### Bug fixes

- _(lsp)_ Find TypeScript and Cargo workspaces below the repository root ([#338](https://github.com/moritzwilksch/diffle/pull/338))
- _(review)_ Expand collapsed context on a jump into a diff not yet hydrated ([#340](https://github.com/moritzwilksch/diffle/pull/340))
- _(ui)_ Lift tooltips above every other layer ([#345](https://github.com/moritzwilksch/diffle/pull/345))

### Testing

- _(lsp)_ Wait for the fake server's log instead of a fixed 50ms ([#335](https://github.com/moritzwilksch/diffle/pull/335))

## [0.2.7](https://github.com/moritzwilksch/diffle/compare/v0.2.6...v0.2.7) - 2026-10-18

### Features

- _(tree)_ Scroll long names sideways, with a toggle to shorten them ([#325](https://github.com/moritzwilksch/diffle/pull/325))
- _(lsp)_ Add vue, astro and tailwindcss support ([#317](https://github.com/moritzwilksch/diffle/pull/317))
- _(lsp)_ Support C# via roslyn-language-server ([#327](https://github.com/moritzwilksch/diffle/pull/327))

### Refactors

- _(ui)_ Build dialogs and tooltips on shadcn with Base UI ([#323](https://github.com/moritzwilksch/diffle/pull/323))
- Split near-cap files, carve `src/server` subfolders ([#329](https://github.com/moritzwilksch/diffle/pull/329))
- _(lsp)_ Decide keywords from the client's grammar instead of semantic tokens ([#334](https://github.com/moritzwilksch/diffle/pull/334))
- Import across directories through an `@/` alias ([#324](https://github.com/moritzwilksch/diffle/pull/324))

### Other

- _(dev)_ Add a pre-commit quality gate ([#322](https://github.com/moritzwilksch/diffle/pull/322))
- _(dev)_ Use lefthook for git hooks ([#330](https://github.com/moritzwilksch/diffle/pull/330))

## [0.2.6](https://github.com/moritzwilksch/diffle/compare/v0.2.5...v0.2.6) - 2026-10-16

### Features

- _(review)_ Toggle line wrapping, scroll long lines sideways ([#314](https://github.com/moritzwilksch/diffle/pull/314))

### Bug fixes

- _(commits)_ Wrap a shown commit's long subject and align range-diff glyphs ([#318](https://github.com/moritzwilksch/diffle/pull/318))

### Documentation

- _(readme)_ Replace the screenshot with a recorded demo ([#310](https://github.com/moritzwilksch/diffle/pull/310))

### Testing

- _(e2e)_ Wait for the file tree after a reload before navigating ([#320](https://github.com/moritzwilksch/diffle/pull/320))

## [0.2.5](https://github.com/moritzwilksch/diffle/compare/v0.2.4...v0.2.5) - 2026-10-12

### Features

- _(comments)_ Keep unsent comment text across close and reload ([#306](https://github.com/moritzwilksch/diffle/pull/306))
- _(screenshot)_ Capture webp and webm, rename skill to `record-screen` ([#313](https://github.com/moritzwilksch/diffle/pull/313))
- _(search)_ Prefill `/` and `g/` with the selected text ([#307](https://github.com/moritzwilksch/diffle/pull/307))

### Bug fixes

- _(tree)_ Hide the ellipsis on names that fit at fractional browser zoom ([#311](https://github.com/moritzwilksch/diffle/pull/311))
- _(review)_ Pin file headers flush to the pane's top edge ([#315](https://github.com/moritzwilksch/diffle/pull/315))

## [0.2.4](https://github.com/moritzwilksch/diffle/compare/v0.2.3...v0.2.4) - 2026-10-07

### Features

- _(comments)_ Acknowledge `yy` on the copy-all button ([#302](https://github.com/moritzwilksch/diffle/pull/302))

### Bug fixes

- _(lsp)_ Hit-test hovered words by pointer, upgrade `@pierre/diffs` ([#303](https://github.com/moritzwilksch/diffle/pull/303))

### Refactors

- _(lsp)_ Classify symbol targets with Shiki scopes, drop tree-sitter ([#304](https://github.com/moritzwilksch/diffle/pull/304))

### Documentation

- _(readme)_ Refresh screenshots for v0.2.3 ([#297](https://github.com/moritzwilksch/diffle/pull/297))

## [0.2.3](https://github.com/moritzwilksch/diffle/compare/v0.2.2...v0.2.3) - 2026-10-07

### Features

- _(sidebar)_ Expand the commit list, list uncommitted changes ([#295](https://github.com/moritzwilksch/diffle/pull/295))

## [0.2.2](https://github.com/moritzwilksch/diffle/compare/v0.2.1...v0.2.2) - 2026-10-06

### Features

- _(help)_ Link docs and GitHub from the help screens ([#288](https://github.com/moritzwilksch/diffle/pull/288))

### Bug fixes

- _(lsp)_ Hit-test words inside word-level diff marks ([#293](https://github.com/moritzwilksch/diffle/pull/293))

## [0.2.1](https://github.com/moritzwilksch/diffle/compare/v0.2.0...v0.2.1) - 2026-10-06

### Features

- _(compare)_ Compare two named ranges like git range-diff ([#286](https://github.com/moritzwilksch/diffle/pull/286))

## [0.2.0](https://github.com/moritzwilksch/diffle/compare/v0.1.9...v0.2.0) - 2026-10-06

### Features

- _(session)_ [**breaking**] Reload a refs comparison on request instead of recomputing it ([#267](https://github.com/moritzwilksch/diffle/pull/267))
- _(lsp)_ Highlight occurrences on hovering ([#275](https://github.com/moritzwilksch/diffle/pull/275))
- _(tree)_ Fold all files down to the active file ([#276](https://github.com/moritzwilksch/diffle/pull/276))
- _(lsp)_ Match symbols by word-start prefixes, case-insensitively ([#278](https://github.com/moritzwilksch/diffle/pull/278))
- _(lsp)_ Peek the highlighted reference in context ([#282](https://github.com/moritzwilksch/diffle/pull/282))

### Bug fixes

- _(settings)_ Trim dialog prose to essentials ([#272](https://github.com/moritzwilksch/diffle/pull/272))
- _(ui)_ Reflow header and comment forms gracefully at narrow widths ([#273](https://github.com/moritzwilksch/diffle/pull/273))
- _(ui)_ Ease guarded button arm, disarm, and feedback labels ([#271](https://github.com/moritzwilksch/diffle/pull/271))
- _(lsp)_ List references when going to a definition from itself ([#280](https://github.com/moritzwilksch/diffle/pull/280))

### Documentation

- Use https://diffle.app for installer script ([#264](https://github.com/moritzwilksch/diffle/pull/264))
- _(readme)_ Refresh light and dark screenshots ([#270](https://github.com/moritzwilksch/diffle/pull/270))
- _(readme)_ Refresh screenshots, re-accept e2e snapshots ([#274](https://github.com/moritzwilksch/diffle/pull/274))
- _(readme)_ Refresh screenshots, re-accept keyboard help snapshot ([#283](https://github.com/moritzwilksch/diffle/pull/283))

### Testing

- Drop low-value tests, give each rule one owner ([#284](https://github.com/moritzwilksch/diffle/pull/284))

### Build and CI

- Add git-cliff for release notes generation ([#265](https://github.com/moritzwilksch/diffle/pull/265))
- Give tests a Windows timeout budget and stop autocrlf rewrites ([#285](https://github.com/moritzwilksch/diffle/pull/285))
- Give tests a Windows timeout budget and stop autocrlf rewrites ([#285](https://github.com/moritzwilksch/diffle/pull/285))

## [0.1.9](https://github.com/moritzwilksch/diffle/compare/v0.1.8...v0.1.9) - 2026-10-01

### Features

- _(screenshot)_ Add a capture runner and fix e2e verb papercuts ([#242](https://github.com/moritzwilksch/diffle/pull/242))
- Add `diffle show` to view a single commit ([#243](https://github.com/moritzwilksch/diffle/pull/243))
- _(review)_ Copy a file's path from its header ([#253](https://github.com/moritzwilksch/diffle/pull/253))
- _(tree)_ Mark a whole directory viewed from its tree row ([#255](https://github.com/moritzwilksch/diffle/pull/255))
- Add commit details in range comparison view ([#245](https://github.com/moritzwilksch/diffle/pull/245))

### Documentation

- Link website ([#247](https://github.com/moritzwilksch/diffle/pull/247))
- _(agents)_ Restrict e2e runs to explicit requests, e2e edits ([#254](https://github.com/moritzwilksch/diffle/pull/254))
- _(readme)_ Trim to installation, core workflows, user-visible limits ([#257](https://github.com/moritzwilksch/diffle/pull/257))
- Mention pierre ([#262](https://github.com/moritzwilksch/diffle/pull/262))

### Testing

- Wait out patch prewarm before rewriting worktree files ([#258](https://github.com/moritzwilksch/diffle/pull/258))
- _(cli)_ Spawn each help text once, outside test timeouts ([#261](https://github.com/moritzwilksch/diffle/pull/261))

### Build and CI

- Build a SEA ([#244](https://github.com/moritzwilksch/diffle/pull/244))
- _(sea)_ Wait for the local release server instead of sleeping ([#252](https://github.com/moritzwilksch/diffle/pull/252))
- Add update-snapshots workflow ([#256](https://github.com/moritzwilksch/diffle/pull/256))
- Wait until e2e test is done in update-snapshots ([#259](https://github.com/moritzwilksch/diffle/pull/259))
- Fix octo-sts subject ([#260](https://github.com/moritzwilksch/diffle/pull/260))

## [0.1.8](https://github.com/moritzwilksch/diffle/compare/v0.1.7...v0.1.8) - 2026-09-30

### Features

- _(comments)_ Render suggestions as a diff from the quoted lines ([#231](https://github.com/moritzwilksch/diffle/pull/231))
- _(review)_ Show binary images as images, with swipe, onion skin and difference views ([#233](https://github.com/moritzwilksch/diffle/pull/233))
- _(review)_ Gv toggles viewed on the file above the cursor ([#240](https://github.com/moritzwilksch/diffle/pull/240))

### Bug fixes

- Improve allowed origin help message ([#226](https://github.com/moritzwilksch/diffle/pull/226))
- _(cli)_ Reject unknown revisions before opening the browser ([#232](https://github.com/moritzwilksch/diffle/pull/232))
- _(review)_ Bring an off-screen file comment into view and focus it ([#235](https://github.com/moritzwilksch/diffle/pull/235))
- _(header)_ Walk the compare menu with j / k and the arrows ([#234](https://github.com/moritzwilksch/diffle/pull/234))
- _(review)_ Prewarm syntax highlighting ahead of scrolling ([#236](https://github.com/moritzwilksch/diffle/pull/236))
- _(client)_ Disable font ligatures ([#237](https://github.com/moritzwilksch/diffle/pull/237))
- _(review)_ Comment on the cursor's line when its number is pressed ([#239](https://github.com/moritzwilksch/diffle/pull/239))

### Testing

- _(fixture)_ Add a deterministic fixture repository ([#214](https://github.com/moritzwilksch/diffle/pull/214))

## [0.1.7](https://github.com/moritzwilksch/diffle/compare/v0.1.6...v0.1.7) - 2026-09-22

### Features

- _(client)_ Bundle Inter and JetBrains Mono ([#215](https://github.com/moritzwilksch/diffle/pull/215))
- _(header)_ Add `HistoryNav` component for back and forward jump navigation ([#222](https://github.com/moritzwilksch/diffle/pull/222))

### Bug fixes

- _(screenshot-change)_ Render design fonts and capture at 2x ([#210](https://github.com/moritzwilksch/diffle/pull/210))
- _(header)_ Show the s shortcut in the diff layout tooltip ([#220](https://github.com/moritzwilksch/diffle/pull/220))

### Refactors

- _(github)_ Talk to GitHub with a token instead of gh ([#221](https://github.com/moritzwilksch/diffle/pull/221))

### Other

- Update screenshots in readme ([#219](https://github.com/moritzwilksch/diffle/pull/219))

## [0.1.6](https://github.com/moritzwilksch/diffle/compare/v0.1.5...v0.1.6) - 2026-09-18

### Features

- _(settings)_ Show the installed version in the settings dialog ([#195](https://github.com/moritzwilksch/diffle/pull/195))
- _(cli)_ Default to working mode without revisions ([#206](https://github.com/moritzwilksch/diffle/pull/206))
- _(ui)_ Restyle segmented controls with a raised selected pill ([#209](https://github.com/moritzwilksch/diffle/pull/209))
- Revamp search behavior ([#208](https://github.com/moritzwilksch/diffle/pull/208))
- Revamp search behavior 2 ([#211](https://github.com/moritzwilksch/diffle/pull/211))

### Bug fixes

- _(review)_ Keep the draft comment's lines tinted and name them in the composer ([#199](https://github.com/moritzwilksch/diffle/pull/199))
- _(review)_ Keep the cursor still when marking a file viewed by mouse ([#198](https://github.com/moritzwilksch/diffle/pull/198))
- _(review)_ Land the held row at the document end in one frame ([#200](https://github.com/moritzwilksch/diffle/pull/200))
- _(review)_ Follow the pointer between words inside one token ([#197](https://github.com/moritzwilksch/diffle/pull/197))
- _(review)_ Select a file when its header is clicked ([#202](https://github.com/moritzwilksch/diffle/pull/202))
- _(lsp)_ Scroll the focused reference out from under its sticky header ([#201](https://github.com/moritzwilksch/diffle/pull/201))
- Nix CI ([#207](https://github.com/moritzwilksch/diffle/pull/207))
- _(review)_ Show a note for a diff without hunks instead of an empty body ([#174](https://github.com/moritzwilksch/diffle/pull/174))

## [0.1.5](https://github.com/moritzwilksch/diffle/compare/v0.1.4...v0.1.5) - 2026-09-15

### Features

- Add nix flake ([#156](https://github.com/moritzwilksch/diffle/pull/156))
- _(ModePicker)_ Default to merge base and remove offset input tooltip ([#163](https://github.com/moritzwilksch/diffle/pull/163))
- _(comments)_ Comment on a whole file, not only on lines ([#160](https://github.com/moritzwilksch/diffle/pull/160))
- _(skills)_ Add symlink for `screenshot-change` skill ([#178](https://github.com/moritzwilksch/diffle/pull/178))
- _(screenshot-change)_ Add video recording support to skill ([#183](https://github.com/moritzwilksch/diffle/pull/183))

### Bug fixes

- _(ui)_ Stop marking Working as expanded in the compare menu ([#159](https://github.com/moritzwilksch/diffle/pull/159))
- _(snapshot)_ Honor linguist-generated gitattributes ([#158](https://github.com/moritzwilksch/diffle/pull/158))
- _(review)_ Show a placeholder when a binary file is expanded ([#173](https://github.com/moritzwilksch/diffle/pull/173))
- _(server)_ Name the rejected header in 403 responses ([#184](https://github.com/moritzwilksch/diffle/pull/184))
- _(review)_ Move to the next unviewed file after v, not the next open one ([#177](https://github.com/moritzwilksch/diffle/pull/177))
- _(review)_ Hold the viewport across split/unified and theme toggles ([#175](https://github.com/moritzwilksch/diffle/pull/175))
- _(tooltip)_ Show tooltips for ellipsized tree rows and titles in shadow roots ([#179](https://github.com/moritzwilksch/diffle/pull/179))
- _(hover)_ Keep the type tooltip open while the pointer is on it ([#176](https://github.com/moritzwilksch/diffle/pull/176))

### Testing

- Make the watcher and highlight tests fast and deterministic ([#181](https://github.com/moritzwilksch/diffle/pull/181))

### Build and CI

- Fix Assign Labels workflow on forks ([#157](https://github.com/moritzwilksch/diffle/pull/157))
- Get rid of id-token: write ([#162](https://github.com/moritzwilksch/diffle/pull/162))

## [0.1.4](https://github.com/moritzwilksch/diffle/compare/v0.1.3...v0.1.4) - 2026-09-11

### Features

- _(cli)_ Add proxy-managed request validation mode ([#154](https://github.com/moritzwilksch/diffle/pull/154))

## [0.1.3](https://github.com/moritzwilksch/diffle/compare/v0.1.2...v0.1.3) - 2026-09-11

### Bug fixes

- _(client)_ Support reverse proxy path prefixes ([#143](https://github.com/moritzwilksch/diffle/pull/143))
- _(cli)_ Show bind address in startup message ([#142](https://github.com/moritzwilksch/diffle/pull/142))

## [0.1.2](https://github.com/moritzwilksch/diffle/compare/v0.1.1...v0.1.2) - 2026-09-11

### Features

- _(lsp)_ Add schema hovers for configuration files ([#138](https://github.com/moritzwilksch/diffle/pull/138))

### Refactors

- Use zod for types ([#135](https://github.com/moritzwilksch/diffle/pull/135))

## [0.1.1](https://github.com/moritzwilksch/diffle/compare/v0.1.0...v0.1.1) - 2026-09-11

### Features

- Add completion command ([#114](https://github.com/moritzwilksch/diffle/pull/114))
- _(lsp)_ Surface loading progress and server diagnostics ([#113](https://github.com/moritzwilksch/diffle/pull/113))

### Bug fixes

- _(client)_ Move focus to the review pane after a mode switch ([#101](https://github.com/moritzwilksch/diffle/pull/101))
- _(ui)_ Resolve several small ui papercuts ([#119](https://github.com/moritzwilksch/diffle/pull/119))
- _(lsp)_ Bound stderr log with its own scroll ([#121](https://github.com/moritzwilksch/diffle/pull/121))
- _(ui)_ Replace slow native tooltips with a fast host ([#122](https://github.com/moritzwilksch/diffle/pull/122))

### Refactors

- _(client)_ Migrate styling to Tailwind CSS ([#109](https://github.com/moritzwilksch/diffle/pull/109))
- Rework github integration ([#125](https://github.com/moritzwilksch/diffle/pull/125))

### Documentation

- Change npm badge link in README ([#93](https://github.com/moritzwilksch/diffle/pull/93))

### Build and CI

- Run the tests and the build on Windows, macOS and arm64 ([#60](https://github.com/moritzwilksch/diffle/pull/60))

## [0.1.0](https://github.com/moritzwilksch/diffle/compare/v0.0.2...v0.1.0) - 2026-09-09

### Features

- GitHub high-contrast syntax themes ([#40](https://github.com/moritzwilksch/diffle/pull/40))
- _(cli)_ `diffle pr` takes a PR number or url ([#39](https://github.com/moritzwilksch/diffle/pull/39))
- Add export endpoint and UI for single comment prompt copy ([#85](https://github.com/moritzwilksch/diffle/pull/85))
- _(client)_ Gate symbol popups with tree-sitter syntax ([#76](https://github.com/moritzwilksch/diffle/pull/76))
- _(lsp)_ Open definitions outside the snapshot read-only ([#79](https://github.com/moritzwilksch/diffle/pull/79))
- Improve compare view ([#89](https://github.com/moritzwilksch/diffle/pull/89))

### Bug fixes

- Empty default mark as viewed ([#31](https://github.com/moritzwilksch/diffle/pull/31))
- _(tests)_ Fix flaky test ([#66](https://github.com/moritzwilksch/diffle/pull/66))
- _(store)_ Reopen a viewed file whose blob changes on refresh ([#74](https://github.com/moritzwilksch/diffle/pull/74))
- Highlight every line of a range comment ([#78](https://github.com/moritzwilksch/diffle/pull/78))
- _(client)_ Open collapsed files from the file tree ([#77](https://github.com/moritzwilksch/diffle/pull/77))
- _(review)_ Toggle files from the full header ([#83](https://github.com/moritzwilksch/diffle/pull/83))
- _(test)_ Signal the cli directly in clone cleanup test ([#86](https://github.com/moritzwilksch/diffle/pull/86))

### Refactors

- Simplify cli, get rid of `diffle branch` ([#81](https://github.com/moritzwilksch/diffle/pull/81))

### Documentation

- Simplify and restructure `README.md` ([#33](https://github.com/moritzwilksch/diffle/pull/33))
- Remove host binding security warning from README ([#34](https://github.com/moritzwilksch/diffle/pull/34))
- Add installation instructions to README ([#37](https://github.com/moritzwilksch/diffle/pull/37))
- Condense and update AGENTS.md architecture and invariants ([#65](https://github.com/moritzwilksch/diffle/pull/65))

### Build and CI

- Verify package-lock.json stays in sync with package.json ([#35](https://github.com/moritzwilksch/diffle/pull/35))
- Add oxlint linting and fix linter violations ([#38](https://github.com/moritzwilksch/diffle/pull/38))
- Add GitHub release notes changelog config ([#90](https://github.com/moritzwilksch/diffle/pull/90))

### Other

- Remove native focus ring from `.review .codeview` ([#55](https://github.com/moritzwilksch/diffle/pull/55))
- Add oxfmt as the formatter, checked in CI ([#43](https://github.com/moritzwilksch/diffle/pull/43))
- Add PR title lint workflow and update AGENTS.md ([#73](https://github.com/moritzwilksch/diffle/pull/73))

## [0.0.2](https://github.com/moritzwilksch/diffle/releases/tag/v0.0.2) - 2026-09-08
