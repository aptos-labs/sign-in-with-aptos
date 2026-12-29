---
"@aptos-labs/siwa": minor
---

Add FIPS 204 ML-DSA-44 support (SingleKey and MultiKey), bump `@aptos-labs/ts-sdk` peer dependency to `^8.1.0`, and lazily register `@aptos-labs/ts-sdk/ml-dsa-44` and `@aptos-labs/ts-sdk/slh-dsa-sha2-128s` on demand during SIWA deserialization while preserving `sideEffects: false`.
