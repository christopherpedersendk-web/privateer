# Run Kattegat Privateer locally

This package contains saved Site version 9 at source commit `dacd608cd2a118eb2a951d243d118b626e2cdbfe`. The game uses plain HTML, JavaScript and Canvas. The `dist` directory is its complete source and playable static build. All music and images are bundled.

## Start the game

1. Extract the ZIP.
2. Open a terminal in the extracted `Kattegat_Privateer_v9` directory.
3. Run the following command with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

On Windows, use `py -3` in place of `python3` if needed.

4. Open http://127.0.0.1:8000/ in a modern browser.
5. Enable Music after a click or tap. Saves and sound settings use the browser's local storage for this address.

Any ordinary static HTTP server serving `dist` can run the game. Python is one convenient option. Opening index.html through an HTTP server enables local audio fetching. The game has no runtime package installation, backend service or Sites account requirement.

## Run automated tests

Install Node.js 24, then run from the extracted package directory.

```sh
node --test tests/acceptance.cjs tests/audio.cjs tests/edge-cases.cjs tests/balance.cjs
node tests/baseline.cjs
```

No npm packages are needed. Expected results are 28 passing automated tests and five passing baseline probes. The test harness substitutes DOM/Canvas/audio interfaces for simulation tests. The separate audio test controls fetch and Web Audio lifecycle. These test limits are described in the existing release-candidate documentation.

## Contents and provenance

- `dist` contains game code, styles, artwork, SVG chart, three MP3 recordings and credits.
- `tests` contains the complete automated test suite and harness.
- `docs` and `README.md` retain the technical documentation and original recorded test results from the exact source commit.
- `export-evidence` contains test results and HTTP portability checks collected from an extracted copy during this export.
- `EXPORT.json` identifies the exact Site version and commit.
- `SOURCE_FILES.sha256` records hashes of every original committed file. Export-only documentation is additional and the game files retain their committed bytes.
- `dist/music/CREDITS.md` contains artist attribution, source links and licence declarations.

The .openai hosting manifest is retained as source provenance. A local HTTP server does not use it. The archive contains the actual source, build and media files and can be used without the internal Git service.

## Verification boundary

Export verification establishes extraction, original-file integrity, automated test execution and static HTTP serving. It does not approve a release or resolve the separate full campaign, licence-assurance or physical-device review findings.
