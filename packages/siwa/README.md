# @aptos-labs/siwa

A comprehensive library of utilities for implementing Sign in with Aptos (SIWA) authentication in your applications.

## Overview

Sign in with Aptos (SIWA) provides a secure and user-friendly way for users to authenticate to off-chain resources by proving ownership of their Aptos account. This library simplifies the implementation of SIWA in both frontend and backend applications.

## Installation

```bash
pnpm add @aptos-labs/siwa
```

## Post-Quantum Accounts (ML-DSA-44 & SLH-DSA-SHA2-128s)

`@aptos-labs/siwa` supports FIPS 204 **ML-DSA-44** and **SLH-DSA-SHA2-128s** `SingleKey` and `MultiKey` accounts with `@aptos-labs/ts-sdk@^8.1.0`.

- `@aptos-labs/siwa`'s async deserializers (`deserializeSignInOutput`, `deserializeSignInPublicKey`, `deserializeSignInSignature`, and `deserializeLegacySignInOutput`) automatically lazy-load `@aptos-labs/ts-sdk/ml-dsa-44` and `@aptos-labs/ts-sdk/slh-dsa-sha2-128s` when deserializing post-quantum keys or signatures. This keeps `sideEffects: false` intact so bundles that do not use post-quantum schemes do not eagerly pull in `@noble/post-quantum`.
- If you call `@aptos-labs/ts-sdk` deserializers directly (`AnyPublicKey.deserialize`, `AnySignature.deserialize`, `MultiKey.deserialize`, `MultiKeySignature.deserialize`) before passing instances to `verifySignInMessage` or `verifySignInSignature`, import `@aptos-labs/ts-sdk/ml-dsa-44` (and/or `@aptos-labs/ts-sdk/slh-dsa-sha2-128s`) explicitly in your application entrypoint.

## Documentation

For more detailed documentation, examples, and API reference, please visit the [official documentation](https://siwa.aptos.dev).
