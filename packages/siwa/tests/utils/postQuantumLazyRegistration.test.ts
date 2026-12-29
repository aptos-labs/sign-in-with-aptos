import {
  AnyPublicKey,
  AnyPublicKeyVariant,
  AnySignature,
  AnySignatureVariant,
  Deserializer,
  MultiKey,
  MultiKeySignature,
  Serializer,
} from "@aptos-labs/ts-sdk";
import { describe, expect, test } from "vitest";
import {
  deserializeSignInPublicKey,
  deserializeSignInSignature,
} from "../../src/utils.js";

// IMPORTANT: Do NOT import `@aptos-labs/ts-sdk/ml-dsa-44` or
// `@aptos-labs/ts-sdk/slh-dsa-sha2-128s` in this file.
// This test verifies that `@aptos-labs/siwa` lazily registers both post-quantum
// subpaths on demand while keeping `sideEffects: false`.

const ML_DSA_44_PUBLIC_KEY_LENGTH = 1312;
const ML_DSA_44_SIGNATURE_LENGTH = 2420;
const SLH_DSA_PUBLIC_KEY_LENGTH = 32;
const SLH_DSA_SIGNATURE_LENGTH = 7856;

function encodeRawAnyKey(variant: number, length: number): Uint8Array {
  const serializer = new Serializer();
  serializer.serializeU32AsUleb128(variant);
  serializer.serializeBytes(new Uint8Array(length));
  return serializer.toUint8Array();
}

function encodeRawMultiKey(
  entries: Array<{ variant: number; length: number }>,
  signaturesRequired: number,
): Uint8Array {
  const serializer = new Serializer();
  serializer.serializeU32AsUleb128(entries.length);
  for (const entry of entries) {
    serializer.serializeU32AsUleb128(entry.variant);
    serializer.serializeBytes(new Uint8Array(entry.length));
  }
  serializer.serializeU8(signaturesRequired);
  return serializer.toUint8Array();
}

function encodeRawMultiKeySignature(
  entries: Array<{ variant: number; length: number }>,
  bitmap: Uint8Array,
): Uint8Array {
  const serializer = new Serializer();
  serializer.serializeU32AsUleb128(entries.length);
  for (const entry of entries) {
    serializer.serializeU32AsUleb128(entry.variant);
    serializer.serializeBytes(new Uint8Array(entry.length));
  }
  serializer.serializeBytes(bitmap);
  return serializer.toUint8Array();
}

describe("lazy post-quantum subpath registration", () => {
  test("lazily registers ML-DSA-44 and SLH-DSA-SHA2-128s during MultiKey and SingleKey deserialization", async () => {
    const mlDsaAnyPkBytes = encodeRawAnyKey(
      AnyPublicKeyVariant.MlDsa44,
      ML_DSA_44_PUBLIC_KEY_LENGTH,
    );
    const mlDsaAnySigBytes = encodeRawAnyKey(
      AnySignatureVariant.MlDsa44,
      ML_DSA_44_SIGNATURE_LENGTH,
    );
    const mixedMultiKeyBytes = encodeRawMultiKey(
      [
        {
          variant: AnyPublicKeyVariant.SlhDsaSha2_128s,
          length: SLH_DSA_PUBLIC_KEY_LENGTH,
        },
        {
          variant: AnyPublicKeyVariant.MlDsa44,
          length: ML_DSA_44_PUBLIC_KEY_LENGTH,
        },
      ],
      2,
    );
    const mixedMultiKeySigBytes = encodeRawMultiKeySignature(
      [
        {
          variant: AnySignatureVariant.SlhDsaSha2_128s,
          length: SLH_DSA_SIGNATURE_LENGTH,
        },
        {
          variant: AnySignatureVariant.MlDsa44,
          length: ML_DSA_44_SIGNATURE_LENGTH,
        },
      ],
      new Uint8Array([0b1100_0000]),
    );

    // Before `@aptos-labs/siwa` triggers lazy registration, direct ts-sdk deserialization fails.
    expect(() =>
      AnyPublicKey.deserialize(new Deserializer(mlDsaAnyPkBytes)),
    ).toThrow("@aptos-labs/ts-sdk/ml-dsa-44");
    expect(() =>
      AnySignature.deserialize(new Deserializer(mlDsaAnySigBytes)),
    ).toThrow("@aptos-labs/ts-sdk/ml-dsa-44");
    expect(() =>
      MultiKey.deserialize(new Deserializer(mixedMultiKeyBytes)),
    ).toThrow("@aptos-labs/ts-sdk/slh-dsa-sha2-128s");

    // Deserializing a mixed SLH-DSA + ML-DSA-44 MultiKey registers both subpaths on demand.
    const multiKey = await deserializeSignInPublicKey(
      "multi_key",
      mixedMultiKeyBytes,
    );
    expect(multiKey).toBeInstanceOf(MultiKey);
    expect((multiKey as MultiKey).publicKeys).toHaveLength(2);
    expect((multiKey as MultiKey).publicKeys[0].variant).toBe(
      AnyPublicKeyVariant.SlhDsaSha2_128s,
    );
    expect((multiKey as MultiKey).publicKeys[1].variant).toBe(
      AnyPublicKeyVariant.MlDsa44,
    );

    const multiKeySig = await deserializeSignInSignature(
      "multi_key",
      mixedMultiKeySigBytes,
    );
    expect(multiKeySig).toBeInstanceOf(MultiKeySignature);
    expect((multiKeySig as MultiKeySignature).signatures[0].variant).toBe(
      AnySignatureVariant.SlhDsaSha2_128s,
    );
    expect((multiKeySig as MultiKeySignature).signatures[1].variant).toBe(
      AnySignatureVariant.MlDsa44,
    );

    // SingleKey ML-DSA-44 deserialization and direct ts-sdk deserializers also work cleanly.
    const singleKeyPk = await deserializeSignInPublicKey(
      "single_key",
      mlDsaAnyPkBytes,
    );
    expect(singleKeyPk).toBeInstanceOf(AnyPublicKey);
    expect((singleKeyPk as AnyPublicKey).variant).toBe(
      AnyPublicKeyVariant.MlDsa44,
    );

    const singleKeySig = await deserializeSignInSignature(
      "single_key",
      mlDsaAnySigBytes,
    );
    expect(singleKeySig).toBeInstanceOf(AnySignature);
    expect((singleKeySig as AnySignature).variant).toBe(
      AnySignatureVariant.MlDsa44,
    );

    // Truncated / malformed ML-DSA-44 payloads propagate the deserialization error cleanly.
    const malformedMlDsaPk = encodeRawAnyKey(AnyPublicKeyVariant.MlDsa44, 16);
    await expect(
      deserializeSignInPublicKey("single_key", malformedMlDsaPk),
    ).rejects.toThrow();
  });
});
