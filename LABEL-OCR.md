# LABEL AI local OCR

The app requests its four engine/model assets only when a user starts OCR. Requests are HTTPS GETs with no credentials/referrer and no image payload. A local Canvas bounds and optionally rotates the PNG/JPEG, then a short-lived Web Worker receives only a local PNG byte array. Closing the section, leaving Food, tapping Cancel or hitting the 120-second limit terminates the worker. Result text stays in the editable review box until the user sends it to the existing label parser; that parser still requires a separate macro confirmation and ordinary diary save.

The maximum is 12 MiB per photo and 32 megapixels, reduced to at most 2,000 pixels on the longest side before it reaches OCR. JPG and PNG are accepted; HEIC must be converted or exported as JPG/PNG first. Runtime can be slow on older phones. Low contrast, mixed columns, punctuation or multiple languages can cause recognition errors. Physical iPhone Safari has not been verified by the automated browser test.

All downloads originate from `https://cdn.jsdelivr.net/npm/`. Their SHA-256 must match before use, including cached downloads. Bilingual cold-start total: 9,694,472 bytes (~9.7 MB or ~9.25 MiB). Files are cached separately from the app shell in Cache Storage (`fitai-label-model-5.1.1-rus-eng-v1`); browser eviction means redownloading is sometimes necessary. If downloading fails, manual text/number entry still works. No OCR model binaries or third-party scripts are copied into this repository.

| Asset under npm CDN | SHA-256 |
| --- | --- |
| `tesseract.js@5.1.1/dist/worker.min.js` | `aca1229639fc9907d86f96e825955a2b7c5716d17f3bc3acd71f9c7ab66181fc` |
| `tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js` | `8f04aa0cc81e7bde33f80e92fa01a7a665f0b4884d098acf5de9c7104a11dfaa` |
| `@tesseract.js-data/rus@1.0.0/4.0.0_best_int/rus.traineddata.gz` | `f51f5edc992249ff9b70a227b22f242dfa47b2b1bbc7ae0ea74908640c101f6a` |
| `@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz` | `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91` |

Upstream license references: [Tesseract.js 5.1.1 (Apache-2.0)](https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/LICENSE.md), [Tesseract.js-core 5.1.1 (Apache-2.0 and upstream notices)](https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/LICENSE), [Russian package metadata (MIT)](https://cdn.jsdelivr.net/npm/@tesseract.js-data/rus@1.0.0/package.json), [English package metadata (MIT)](https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/package.json), and [underlying Tessdata models (Apache-2.0)](https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE).

`node --test tests/neural-ocr.test.cjs` runs format/limits/pin checks. With Playwright and Chromium installed, `node tests/neural-ocr.browser.cjs` runs the real downloaded worker and model on a generated Russian/English label, verifies only GET requests to the asset CDN, reruns with network disabled and aborts a running OCR job. Optional `FITAI_TEST_PROXY` and `FITAI_CHROMIUM_ENGINE` are supported by that test harness.
