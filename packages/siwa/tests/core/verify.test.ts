import {
  Account,
  AnySignature,
  Ed25519Account,
  Ed25519Signature,
  MultiKeyAccount,
  MultiKeySignature,
  type PublicKey,
} from "@aptos-labs/ts-sdk";
import {
  MlDsa44PrivateKey,
  MlDsa44Signature,
} from "@aptos-labs/ts-sdk/ml-dsa-44";
import {
  SlhDsaSha2128sPrivateKey,
  SlhDsaSha2128sSignature,
} from "@aptos-labs/ts-sdk/slh-dsa-sha2-128s";
import {
  AccountInfo,
  type AptosSignInBoundFields,
  type AptosSignInInput,
} from "@aptos-labs/wallet-standard";
import { describe, expect, test } from "vitest";
import {
  createSignInMessage,
  createSignInSigningMessage,
  verifySignInMessage,
  verifySignInSignature,
} from "../../src/core.js";
import {
  deserializeSignInOutput,
  serializeSignInOutput,
} from "../../src/serializers.js";
import { testMainnet } from "../lib/clients.js";
import { ed25519Account } from "../lib/constants.js";

const defaultFieldsInput = {
  domain: "example.com",
  uri: "https://example.com",
  address: ed25519Account.accountAddress.toString(),
  version: "1",
  chainId: "aptos:mainnet",
  nonce: "abc123",
} satisfies AptosSignInInput & AptosSignInBoundFields;

const extraFieldsInput = {
  ...defaultFieldsInput,
  statement: "Sign in to Example.com",
  nonce: "abc123",
  issuedAt: "2023-01-01T00:00:00Z",
  expirationTime: "2099-01-01T00:00:00Z",
  notBefore: "2023-01-01T00:00:00Z",
  requestId: "req123",
  resources: ["resource1", "resource2"],
} satisfies AptosSignInInput & AptosSignInBoundFields;

describe("verifySignInMessage", () => {
  test("verifies matching input and string message", async () => {
    const result = await verifySignInMessage({
      expected: defaultFieldsInput,
      input: defaultFieldsInput,
      publicKey: ed25519Account.publicKey,
    });
    expect(result.valid).toBe(true);
  });

  test.each([
    // Field, mismatched value, expected error
    ["domain", "different.com", "message_domain_mismatch"],
    ["address", "0x456", "message_address_mismatch"],
    ["statement", "Sign in to Example.com", "message_statement_mismatch"],
    ["uri", "https://different.com", "message_uri_mismatch"],
    ["version", "2", "message_version_mismatch"],
    ["chainId", "aptos:testnet", "message_chain_id_mismatch"],
    ["nonce", "def456", "message_nonce_mismatch"],
    ["issuedAt", "2023-01-01T00:00:00Z", "message_issued_at_mismatch"],
    [
      "expirationTime",
      "2050-01-01T00:00:00Z",
      "message_expiration_time_mismatch",
    ],
    ["notBefore", "2023-01-01T00:00:00Z", "message_not_before_mismatch"],
    ["requestId", "req456", "message_request_id_mismatch"],
  ])("fails when %s mismatch", async (field, value, expectedError) => {
    const result = await verifySignInMessage(
      {
        expected: { ...defaultFieldsInput, [field]: value },
        input: defaultFieldsInput,
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toEqual([expectedError]);
    }
  });

  test("fails when resources is missing", async () => {
    const result = await verifySignInMessage(
      {
        expected: { ...defaultFieldsInput, resources: ["resource1"] },
        input: defaultFieldsInput,
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid)
      expect(result.errors).toEqual(["message_resources_missing"]);
  });

  test("fails when resources mismatch", async () => {
    const result = await verifySignInMessage(
      {
        expected: { ...extraFieldsInput, resources: ["resource1"] },
        input: extraFieldsInput,
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid)
      expect(result.errors).toEqual(["message_resources_mismatch"]);
  });

  test("fails when resources is unexpected", async () => {
    const result = await verifySignInMessage(
      {
        expected: { ...extraFieldsInput, resources: undefined },
        input: extraFieldsInput,
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid)
      expect(result.errors).toEqual(["message_resources_unexpected"]);
  });

  test("fails when public key is invalid", async () => {
    const result = await verifySignInMessage(
      {
        expected: defaultFieldsInput,
        input: defaultFieldsInput,
        publicKey: {} as PublicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toEqual(["invalid_public_key"]);
  });

  test("fails when public key's auth key does not match message address", async () => {
    const account = Ed25519Account.generate();
    const result = await verifySignInMessage(
      {
        expected: defaultFieldsInput,
        input: defaultFieldsInput,
        publicKey: account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toEqual(["invalid_auth_key"]);
  });

  test("fails when message is expired", async () => {
    const result = await verifySignInMessage(
      {
        expected: {
          ...defaultFieldsInput,
          expirationTime: "2023-01-01T00:00:00Z",
        },
        input: {
          ...defaultFieldsInput,
          expirationTime: "2023-01-01T00:00:00Z",
        },
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toEqual(["message_expired"]);
  });

  test("fails when message is not valid yet", async () => {
    const result = await verifySignInMessage(
      {
        expected: {
          ...defaultFieldsInput,
          notBefore: "2030-01-01T00:00:00Z",
        },
        input: {
          ...defaultFieldsInput,
          notBefore: "2030-01-01T00:00:00Z",
        },
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toEqual(["message_not_yet_valid"]);
  });

  test("verifies when resources are excluded", async () => {
    const result = await verifySignInMessage(
      {
        expected: { ...extraFieldsInput },
        input: {
          ...extraFieldsInput,
          resources: ["resource1", "resource2:placeholder"],
        },
        publicKey: ed25519Account.publicKey,
      },
      { aptos: testMainnet, excludedResources: ["resource2"] },
    );
    expect(result.valid).toBe(true);
  });
});

describe("verifySignInSignature", () => {
  const publicKey = ed25519Account.publicKey;

  test("verifies valid signature and message", async () => {
    const message = createSignInMessage(defaultFieldsInput);
    const result = await verifySignInSignature({
      publicKey,
      signature: ed25519Account.sign(createSignInSigningMessage(message)),
      input: defaultFieldsInput,
    });
    expect(result.valid).toBe(true);
  });

  test("fails when signature is invalid", async () => {
    const result = await verifySignInSignature({
      publicKey,
      signature: new Ed25519Signature(new Uint8Array(64)),
      input: defaultFieldsInput,
    });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toEqual(["invalid_signature"]);
  });

  test("uses correct client when provided", async () => {
    const message = createSignInMessage(defaultFieldsInput);
    const result = await verifySignInSignature(
      {
        publicKey,
        signature: ed25519Account.sign(createSignInSigningMessage(message)),
        input: defaultFieldsInput,
      },
      { aptos: testMainnet },
    );
    expect(result.valid).toBe(true);
  });

  test("verifies valid SLH-DSA SingleKey message and signature", async () => {
    const slhDsaAccount = Account.fromPrivateKey({
      privateKey: SlhDsaSha2128sPrivateKey.generate(),
    });
    const slhDsaInput = {
      ...defaultFieldsInput,
      address: slhDsaAccount.accountAddress.toString(),
    };
    const messageResult = await verifySignInMessage(
      {
        expected: slhDsaInput,
        input: slhDsaInput,
        publicKey: slhDsaAccount.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(messageResult.valid).toBe(true);

    const message = createSignInMessage(slhDsaInput);
    const signatureResult = await verifySignInSignature(
      {
        publicKey: slhDsaAccount.publicKey,
        signature: slhDsaAccount.sign(createSignInSigningMessage(message)),
        input: slhDsaInput,
      },
      { aptos: testMainnet },
    );
    expect(signatureResult.valid).toBe(true);

    const invalidResult = await verifySignInSignature(
      {
        publicKey: slhDsaAccount.publicKey,
        signature: new AnySignature(
          new SlhDsaSha2128sSignature(
            new Uint8Array(SlhDsaSha2128sSignature.LENGTH),
          ),
        ),
        input: slhDsaInput,
      },
      { aptos: testMainnet },
    );
    expect(invalidResult.valid).toBe(false);
    if (!invalidResult.valid) {
      expect(invalidResult.errors).toEqual(["invalid_signature"]);
    }
  }, 60_000);

  test("verifies valid ML-DSA-44 SingleKey message, signature, and serialization round-trip", async () => {
    const mlDsaAccount = Account.fromPrivateKey({
      privateKey: new MlDsa44PrivateKey(
        "ml-dsa-44-priv-0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
      ),
    });
    expect(mlDsaAccount.accountAddress.toString()).toBe(
      "0x044c40b6eb07f92061b21e81ccad59af7431cc5c16f9d87cc4f4a38bf8831373",
    );

    const mlDsaInput = {
      ...defaultFieldsInput,
      address: mlDsaAccount.accountAddress.toString(),
    };
    const message = createSignInMessage(mlDsaInput);
    const signingMessage = createSignInSigningMessage(message);
    const signature = mlDsaAccount.sign(signingMessage);

    const serialized = serializeSignInOutput({
      type: "single_key",
      signature,
      input: mlDsaInput,
      account: new AccountInfo({
        address: mlDsaAccount.accountAddress,
        publicKey: mlDsaAccount.publicKey,
      }),
    });
    const deserialized = await deserializeSignInOutput(serialized);

    const messageResult = await verifySignInMessage(
      {
        expected: mlDsaInput,
        input: deserialized.input,
        publicKey: deserialized.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(messageResult.valid).toBe(true);

    const signatureResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: deserialized.signature,
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(signatureResult.valid).toBe(true);

    // Rejects bare (unwrapped) MlDsa44PublicKey
    const bareKeyResult = await verifySignInMessage(
      {
        expected: mlDsaInput,
        input: mlDsaInput,
        publicKey: mlDsaAccount.publicKey.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(bareKeyResult.valid).toBe(false);
    if (!bareKeyResult.valid) {
      expect(bareKeyResult.errors).toEqual(["invalid_public_key"]);
    }

    // Rejects mismatched account address
    const otherMlDsaAccount = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const wrongAuthKeyResult = await verifySignInMessage(
      {
        expected: mlDsaInput,
        input: mlDsaInput,
        publicKey: otherMlDsaAccount.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(wrongAuthKeyResult.valid).toBe(false);
    if (!wrongAuthKeyResult.valid) {
      expect(wrongAuthKeyResult.errors).toEqual(["invalid_auth_key"]);
    }

    // Rejects all-zero simulation dummy signature
    const zeroSigResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: new AnySignature(
          new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
        ),
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(zeroSigResult.valid).toBe(false);
    if (!zeroSigResult.valid) {
      expect(zeroSigResult.errors).toEqual(["invalid_signature"]);
    }

    // Rejects bit-flipped ML-DSA-44 signature
    const corruptedBytes = new Uint8Array(signature.signature.toUint8Array());
    corruptedBytes[0] ^= 0xff;
    const corruptedSigResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: new AnySignature(new MlDsa44Signature(corruptedBytes)),
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(corruptedSigResult.valid).toBe(false);
    if (!corruptedSigResult.valid) {
      expect(corruptedSigResult.errors).toEqual(["invalid_signature"]);
    }

    // Rejects signature from a different ML-DSA-44 key
    const wrongKeySigResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: otherMlDsaAccount.sign(signingMessage),
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(wrongKeySigResult.valid).toBe(false);
    if (!wrongKeySigResult.valid) {
      expect(wrongKeySigResult.errors).toEqual(["invalid_signature"]);
    }

    // Rejects mismatched AnySignature variant (Ed25519 signature against ML-DSA-44 key)
    const mismatchedVariantResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: new AnySignature(ed25519Account.sign(signingMessage)),
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(mismatchedVariantResult.valid).toBe(false);
    if (!mismatchedVariantResult.valid) {
      expect(mismatchedVariantResult.errors).toEqual(["invalid_signature"]);
    }

    // Rejects tampered SIWA input after signing
    const tamperedInputResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: deserialized.signature,
        input: { ...deserialized.input, nonce: "tampered" },
      },
      { aptos: testMainnet },
    );
    expect(tamperedInputResult.valid).toBe(false);
    if (!tamperedInputResult.valid) {
      expect(tamperedInputResult.errors).toEqual(["invalid_signature"]);
    }
  });

  test("verifies valid ML-DSA-44 + Ed25519 MultiKey message, signature, and round-trip", async () => {
    const mlDsaSigner = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const ed25519Signer = Ed25519Account.generate();
    const multiKeyAccount = MultiKeyAccount.fromPublicKeysAndSigners({
      publicKeys: [mlDsaSigner.publicKey, ed25519Signer.publicKey],
      signaturesRequired: 2,
      signers: [mlDsaSigner, ed25519Signer],
    });

    const multiKeyInput = {
      ...defaultFieldsInput,
      address: multiKeyAccount.accountAddress.toString(),
    };
    const signingMessage = createSignInSigningMessage(
      createSignInMessage(multiKeyInput),
    );
    const signature = multiKeyAccount.sign(signingMessage);

    const serialized = serializeSignInOutput({
      type: "multi_key",
      signature,
      input: multiKeyInput,
      account: new AccountInfo({
        address: multiKeyAccount.accountAddress,
        publicKey: multiKeyAccount.publicKey,
      }),
    });
    const deserialized = await deserializeSignInOutput(serialized);

    const messageResult = await verifySignInMessage(
      {
        expected: multiKeyInput,
        input: deserialized.input,
        publicKey: deserialized.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(messageResult.valid).toBe(true);

    const signatureResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: deserialized.signature,
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(signatureResult.valid).toBe(true);

    // Rejects wrong MultiKey auth key
    const wrongAddrResult = await verifySignInMessage(
      {
        expected: {
          ...multiKeyInput,
          address: mlDsaSigner.accountAddress.toString(),
        },
        input: {
          ...multiKeyInput,
          address: mlDsaSigner.accountAddress.toString(),
        },
        publicKey: deserialized.publicKey,
      },
      { aptos: testMainnet },
    );
    expect(wrongAddrResult.valid).toBe(false);
    if (!wrongAddrResult.valid) {
      expect(wrongAddrResult.errors).toEqual(["invalid_auth_key"]);
    }

    // Rejects invalid (all-zero) ML-DSA-44 inner signature
    const invalidInnerSig = new MultiKeySignature({
      signatures: [
        new AnySignature(
          new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
        ),
        new AnySignature(ed25519Signer.sign(signingMessage)),
      ],
      bitmap: multiKeyAccount.publicKey.createBitmap({ bits: [0, 1] }),
    });
    const invalidInnerResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: invalidInnerSig,
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(invalidInnerResult.valid).toBe(false);
    if (!invalidInnerResult.valid) {
      expect(invalidInnerResult.errors).toEqual(["invalid_signature"]);
    }

    // Rejects insufficient signatures (1-of-2 when 2 required)
    const insufficientSig = new MultiKeySignature({
      signatures: [mlDsaSigner.sign(signingMessage)],
      bitmap: multiKeyAccount.publicKey.createBitmap({ bits: [0] }),
    });
    const insufficientResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: insufficientSig,
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(insufficientResult.valid).toBe(false);
    if (!insufficientResult.valid) {
      expect(insufficientResult.errors).toEqual(["invalid_signature"]);
    }

    // Rejects tampered message
    const tamperedResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: deserialized.signature,
        input: { ...deserialized.input, nonce: "tampered" },
      },
      { aptos: testMainnet },
    );
    expect(tamperedResult.valid).toBe(false);
    if (!tamperedResult.valid) {
      expect(tamperedResult.errors).toEqual(["invalid_signature"]);
    }
  });

  test("verifies valid pure ML-DSA-44 2-of-2 MultiKey SIWA flow", async () => {
    const signerA = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const signerB = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const multiKeyAccount = MultiKeyAccount.fromPublicKeysAndSigners({
      publicKeys: [signerA.publicKey, signerB.publicKey],
      signaturesRequired: 2,
      signers: [signerA, signerB],
    });

    const multiKeyInput = {
      ...defaultFieldsInput,
      address: multiKeyAccount.accountAddress.toString(),
    };
    const signingMessage = createSignInSigningMessage(
      createSignInMessage(multiKeyInput),
    );
    const serialized = serializeSignInOutput({
      type: "multi_key",
      signature: multiKeyAccount.sign(signingMessage),
      input: multiKeyInput,
      account: new AccountInfo({
        address: multiKeyAccount.accountAddress,
        publicKey: multiKeyAccount.publicKey,
      }),
    });
    const deserialized = await deserializeSignInOutput(serialized);

    expect(
      (
        await verifySignInMessage(
          {
            expected: multiKeyInput,
            input: deserialized.input,
            publicKey: deserialized.publicKey,
          },
          { aptos: testMainnet },
        )
      ).valid,
    ).toBe(true);

    expect(
      (
        await verifySignInSignature(
          {
            publicKey: deserialized.publicKey,
            signature: deserialized.signature,
            input: deserialized.input,
          },
          { aptos: testMainnet },
        )
      ).valid,
    ).toBe(true);

    const invalidResult = await verifySignInSignature(
      {
        publicKey: deserialized.publicKey,
        signature: new MultiKeySignature({
          signatures: [
            signerA.sign(signingMessage),
            new AnySignature(
              new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
            ),
          ],
          bitmap: multiKeyAccount.publicKey.createBitmap({ bits: [0, 1] }),
        }),
        input: deserialized.input,
      },
      { aptos: testMainnet },
    );
    expect(invalidResult.valid).toBe(false);
    if (!invalidResult.valid) {
      expect(invalidResult.errors).toEqual(["invalid_signature"]);
    }
  });
});
