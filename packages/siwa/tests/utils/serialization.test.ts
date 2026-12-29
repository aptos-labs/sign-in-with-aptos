import {
  EIP1193DerivedPublicKey,
  EIP1193PersonalSignature,
} from "@aptos-labs/derived-wallet-ethereum";
import { SolanaDerivedPublicKey } from "@aptos-labs/derived-wallet-solana";
import {
  Account,
  AnyPublicKey,
  AnySignature,
  Ed25519Account,
  Ed25519PublicKey,
  Ed25519Signature,
  MultiEd25519PublicKey,
  MultiEd25519Signature,
  MultiKey,
  MultiKeyAccount,
  MultiKeySignature,
  SigningScheme,
} from "@aptos-labs/ts-sdk";
import {
  MlDsa44PrivateKey,
  MlDsa44PublicKey,
  MlDsa44Signature,
} from "@aptos-labs/ts-sdk/ml-dsa-44";
import {
  SlhDsaSha2128sPublicKey,
  SlhDsaSha2128sSignature,
} from "@aptos-labs/ts-sdk/slh-dsa-sha2-128s";
import { AccountInfo } from "@aptos-labs/wallet-standard";
import { PublicKey as SolanaPublicKey } from "@solana/web3.js";
import { describe, expect, test } from "vitest";
import {
  createSignInMessage,
  createSignInSigningMessage,
} from "../../src/core.js";
import {
  deserializeLegacySignInOutput,
  serializeLegacySignInOutput,
} from "../../src/legacy/serializers.js";
import {
  CURRENT_SERIALIZATION_VERSION,
  deserializeSignInOutput,
  serializeSignInOutput,
} from "../../src/serializers.js";
import {
  deserializeSignInPublicKey,
  deserializeSignInSignature,
  generateNonce,
} from "../../src/utils.js";

describe("deserializeSignInPublicKey", () => {
  test("should deserialize a Ed25519PublicKey using string", async () => {
    const publicKey = new Ed25519PublicKey(new Uint8Array(32));
    expect(
      await deserializeSignInPublicKey("ed25519", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a MultiEd25519PublicKey using string", async () => {
    const publicKey = new MultiEd25519PublicKey({
      publicKeys: [
        new Ed25519PublicKey(new Uint8Array(32)),
        new Ed25519PublicKey(new Uint8Array(32)),
      ],
      threshold: 1,
    });
    expect(
      await deserializeSignInPublicKey("multi_ed25519", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a SingleKey using string", async () => {
    const publicKey = new AnyPublicKey(
      new Ed25519PublicKey(new Uint8Array(32)),
    );
    expect(
      await deserializeSignInPublicKey("single_key", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize an SLH-DSA SingleKey using string", async () => {
    const publicKey = new AnyPublicKey(
      new SlhDsaSha2128sPublicKey(new Uint8Array(32)),
    );
    expect(
      await deserializeSignInPublicKey("single_key", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize an ML-DSA-44 SingleKey using string", async () => {
    const publicKey = new AnyPublicKey(
      new MlDsa44PublicKey(new Uint8Array(MlDsa44PublicKey.LENGTH)),
    );
    expect(
      await deserializeSignInPublicKey("single_key", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a MultiKey using string", async () => {
    const publicKey = new MultiKey({
      publicKeys: [
        new Ed25519PublicKey(new Uint8Array(32)),
        new Ed25519PublicKey(new Uint8Array(32)),
      ],
      signaturesRequired: 1,
    });
    expect(
      await deserializeSignInPublicKey("multi_key", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize an ML-DSA-44 MultiKey using string", async () => {
    const publicKey = new MultiKey({
      publicKeys: [
        new MlDsa44PublicKey(new Uint8Array(MlDsa44PublicKey.LENGTH)),
        new Ed25519PublicKey(new Uint8Array(32)),
      ],
      signaturesRequired: 2,
    });
    expect(
      await deserializeSignInPublicKey("multi_key", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a mixed post-quantum MultiKey using string", async () => {
    const publicKey = new MultiKey({
      publicKeys: [
        new MlDsa44PublicKey(new Uint8Array(MlDsa44PublicKey.LENGTH)),
        new SlhDsaSha2128sPublicKey(new Uint8Array(32)),
      ],
      signaturesRequired: 2,
    });
    expect(
      await deserializeSignInPublicKey("multi_key", publicKey.bcsToBytes()),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a SolanaDerivedPublicKey using string", async () => {
    const publicKey = new SolanaDerivedPublicKey({
      domain: "example.com",
      solanaPublicKey: new SolanaPublicKey(new Uint8Array(32)),
      authenticationFunction: "0x1::solana_derivable_account::authenticate",
    });
    expect(
      await deserializeSignInPublicKey(
        "solana_derived",
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a EIP1193DerivedPublicKey using string", async () => {
    const publicKey = new EIP1193DerivedPublicKey({
      domain: "example.com",
      ethereumAddress: "0x1234567890123456789012345678901234567890",
      authenticationFunction: "0x1::ethereum_derivable_account::authenticate",
    });
    expect(
      await deserializeSignInPublicKey(
        "ethereum_derived",
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a Ed25519PublicKey using SigningScheme", async () => {
    const publicKey = new Ed25519PublicKey(new Uint8Array(32));
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.Ed25519,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a MultiEd25519PublicKey using SigningScheme", async () => {
    const publicKey = new MultiEd25519PublicKey({
      publicKeys: [
        new Ed25519PublicKey(new Uint8Array(32)),
        new Ed25519PublicKey(new Uint8Array(32)),
      ],
      threshold: 1,
    });
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.MultiEd25519,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a SingleKey using SigningScheme", async () => {
    const publicKey = new AnyPublicKey(
      new Ed25519PublicKey(new Uint8Array(32)),
    );
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.SingleKey,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize an SLH-DSA SingleKey using SigningScheme", async () => {
    const publicKey = new AnyPublicKey(
      new SlhDsaSha2128sPublicKey(new Uint8Array(32)),
    );
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.SingleKey,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize an ML-DSA-44 SingleKey using SigningScheme", async () => {
    const publicKey = new AnyPublicKey(
      new MlDsa44PublicKey(new Uint8Array(MlDsa44PublicKey.LENGTH)),
    );
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.SingleKey,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize a MultiKey using SigningScheme", async () => {
    const publicKey = new MultiKey({
      publicKeys: [
        new Ed25519PublicKey(new Uint8Array(32)),
        new Ed25519PublicKey(new Uint8Array(32)),
      ],
      signaturesRequired: 1,
    });
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.MultiKey,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("should deserialize an ML-DSA-44 MultiKey using SigningScheme", async () => {
    const publicKey = new MultiKey({
      publicKeys: [
        new MlDsa44PublicKey(new Uint8Array(MlDsa44PublicKey.LENGTH)),
        new Ed25519PublicKey(new Uint8Array(32)),
      ],
      signaturesRequired: 2,
    });
    expect(
      await deserializeSignInPublicKey(
        SigningScheme.MultiKey,
        publicKey.bcsToBytes(),
      ),
    ).toStrictEqual(publicKey);
  });

  test("throw error if the public key scheme string is not valid", async () => {
    await expect(
      deserializeSignInPublicKey("invalid" as "ed25519", new Uint8Array(64)),
    ).rejects.toThrow();
    await expect(
      deserializeSignInPublicKey(100 as SigningScheme, new Uint8Array(64)),
    ).rejects.toThrow();
  });
});

describe("deserializeSignInSignature", () => {
  test("should deserialize a Ed25519Signature using string", async () => {
    const signature = new Ed25519Signature(new Uint8Array(64));
    expect(
      await deserializeSignInSignature("ed25519", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize a MultiEd25519Signature using string", async () => {
    const signature = new MultiEd25519Signature({
      signatures: [new Ed25519Signature(new Uint8Array(64))],
      bitmap: [0],
    });
    expect(
      await deserializeSignInSignature("multi_ed25519", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize a SingleKey using string", async () => {
    const signature = new AnySignature(
      new Ed25519Signature(new Uint8Array(64)),
    );
    expect(
      await deserializeSignInSignature("single_key", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize an SLH-DSA SingleKey signature using string", async () => {
    const signature = new AnySignature(
      new SlhDsaSha2128sSignature(
        new Uint8Array(SlhDsaSha2128sSignature.LENGTH),
      ),
    );
    expect(
      await deserializeSignInSignature("single_key", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize an ML-DSA-44 SingleKey signature using string", async () => {
    const signature = new AnySignature(
      new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
    );
    expect(
      await deserializeSignInSignature("single_key", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize a MultiKey using string", async () => {
    const signature = new MultiKeySignature({
      signatures: [new Ed25519Signature(new Uint8Array(64))],
      bitmap: [0],
    });
    expect(
      await deserializeSignInSignature("multi_key", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize an ML-DSA-44 MultiKey signature using string", async () => {
    const signature = new MultiKeySignature({
      signatures: [
        new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
        new Ed25519Signature(new Uint8Array(64)),
      ],
      bitmap: [0, 1],
    });
    expect(
      await deserializeSignInSignature("multi_key", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize a mixed post-quantum MultiKey signature using string", async () => {
    const signature = new MultiKeySignature({
      signatures: [
        new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
        new SlhDsaSha2128sSignature(
          new Uint8Array(SlhDsaSha2128sSignature.LENGTH),
        ),
      ],
      bitmap: [0, 1],
    });
    expect(
      await deserializeSignInSignature("multi_key", signature.bcsToBytes()),
    ).toStrictEqual(signature);
  });

  test("should deserialize a SolanaDerivedSignature using string", async () => {
    // Solana derived uses Ed25519Signature internally
    const signature = new Ed25519Signature(new Uint8Array(64));
    expect(
      await deserializeSignInSignature(
        "solana_derived",
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize a EIP1193PersonalSignature using string", async () => {
    const signature = new EIP1193PersonalSignature(new Uint8Array(65));
    expect(
      await deserializeSignInSignature(
        "ethereum_derived",
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize a Ed25519Signature using SigningScheme", async () => {
    const signature = new Ed25519Signature(new Uint8Array(64));
    expect(
      await deserializeSignInSignature(
        SigningScheme.Ed25519,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize a MultiEd25519Signature using SigningScheme", async () => {
    const signature = new MultiEd25519Signature({
      signatures: [new Ed25519Signature(new Uint8Array(64))],
      bitmap: [0],
    });
    expect(
      await deserializeSignInSignature(
        SigningScheme.MultiEd25519,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize a SingleKey using SigningScheme", async () => {
    const signature = new AnySignature(
      new Ed25519Signature(new Uint8Array(64)),
    );
    expect(
      await deserializeSignInSignature(
        SigningScheme.SingleKey,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize an SLH-DSA SingleKey signature using SigningScheme", async () => {
    const signature = new AnySignature(
      new SlhDsaSha2128sSignature(
        new Uint8Array(SlhDsaSha2128sSignature.LENGTH),
      ),
    );
    expect(
      await deserializeSignInSignature(
        SigningScheme.SingleKey,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize an ML-DSA-44 SingleKey signature using SigningScheme", async () => {
    const signature = new AnySignature(
      new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
    );
    expect(
      await deserializeSignInSignature(
        SigningScheme.SingleKey,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize a MultiKey using SigningScheme", async () => {
    const signature = new MultiKeySignature({
      signatures: [new Ed25519Signature(new Uint8Array(64))],
      bitmap: [0],
    });
    expect(
      await deserializeSignInSignature(
        SigningScheme.MultiKey,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("should deserialize an ML-DSA-44 MultiKey signature using SigningScheme", async () => {
    const signature = new MultiKeySignature({
      signatures: [
        new MlDsa44Signature(new Uint8Array(MlDsa44Signature.LENGTH)),
        new Ed25519Signature(new Uint8Array(64)),
      ],
      bitmap: [0, 1],
    });
    expect(
      await deserializeSignInSignature(
        SigningScheme.MultiKey,
        signature.bcsToBytes(),
      ),
    ).toStrictEqual(signature);
  });

  test("throw error if the signature scheme string is not valid", async () => {
    await expect(
      deserializeSignInSignature("invalid" as "ed25519", new Uint8Array(64)),
    ).rejects.toThrow();
    await expect(
      deserializeSignInSignature(100 as SigningScheme, new Uint8Array(64)),
    ).rejects.toThrow();
  });
});

describe("serializeSignInOutput / deserializeSignInOutput", () => {
  test("round-trips an ML-DSA-44 SingleKey SIWA output", async () => {
    const account = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const input = {
      domain: "example.com",
      uri: "https://example.com",
      address: account.accountAddress.toString(),
      version: "1",
      chainId: "aptos:mainnet",
      nonce: "abc123",
    };
    const signature = account.sign(
      createSignInSigningMessage(createSignInMessage(input)),
    );
    const serialized = serializeSignInOutput({
      type: "single_key",
      signature,
      input,
      account: new AccountInfo({
        address: account.accountAddress,
        publicKey: account.publicKey,
      }),
    });

    expect(serialized.version).toBe(CURRENT_SERIALIZATION_VERSION);
    const deserialized = await deserializeSignInOutput(serialized);
    expect(deserialized.version).toBe("3");
    expect(deserialized.type).toBe("single_key");
    expect(deserialized.input).toStrictEqual(input);
    expect(deserialized.publicKey).toStrictEqual(account.publicKey);
    expect(deserialized.signature).toStrictEqual(signature);
  });

  test("round-trips an ML-DSA-44 MultiKey SIWA output", async () => {
    const mlDsaSigner = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const ed25519Signer = Ed25519Account.generate();
    const multiKeyAccount = MultiKeyAccount.fromPublicKeysAndSigners({
      publicKeys: [mlDsaSigner.publicKey, ed25519Signer.publicKey],
      signaturesRequired: 2,
      signers: [mlDsaSigner, ed25519Signer],
    });
    const input = {
      domain: "example.com",
      uri: "https://example.com",
      address: multiKeyAccount.accountAddress.toString(),
      version: "1",
      chainId: "aptos:mainnet",
      nonce: "abc123",
    };
    const signature = multiKeyAccount.sign(
      createSignInSigningMessage(createSignInMessage(input)),
    );
    const serialized = serializeSignInOutput({
      type: "multi_key",
      signature,
      input,
      account: new AccountInfo({
        address: multiKeyAccount.accountAddress,
        publicKey: multiKeyAccount.publicKey,
      }),
    });

    const deserialized = await deserializeSignInOutput(serialized);
    expect(deserialized.type).toBe("multi_key");
    expect(deserialized.publicKey).toStrictEqual(multiKeyAccount.publicKey);
    expect(deserialized.signature).toStrictEqual(signature);
  });

  test("rejects unsupported version or scheme", async () => {
    await expect(
      deserializeSignInOutput({
        version: "99" as "3",
        type: "single_key",
        signature: "0x00",
        publicKey: "0x00",
        input: {
          domain: "example.com",
          uri: "https://example.com",
          address: "0x1",
          version: "1",
          chainId: "aptos:mainnet",
          nonce: "abc123",
        },
      }),
    ).rejects.toThrow("Unexpected serialization version: 99");

    await expect(
      deserializeSignInOutput({
        version: "3",
        type: "unknown_scheme",
        signature: "0x00",
        publicKey: "0x00",
        input: {
          domain: "example.com",
          uri: "https://example.com",
          address: "0x1",
          version: "1",
          chainId: "aptos:mainnet",
          nonce: "abc123",
        },
      }),
    ).rejects.toThrow("Unexpected public key scheme: unknown_scheme");
  });
});

describe("serializeLegacySignInOutput / deserializeLegacySignInOutput", () => {
  test("round-trips ML-DSA-44 SingleKey and MultiKey legacy outputs", async () => {
    const mlDsaSigner = Account.fromPrivateKey({
      privateKey: MlDsa44PrivateKey.generate(),
    });
    const ed25519Signer = Ed25519Account.generate();
    const multiKeyAccount = MultiKeyAccount.fromPublicKeysAndSigners({
      publicKeys: [mlDsaSigner.publicKey, ed25519Signer.publicKey],
      signaturesRequired: 2,
      signers: [mlDsaSigner, ed25519Signer],
    });
    const message = "APTOS\nmessage: legacy test\nnonce: abc123";

    const singleSerialized = serializeLegacySignInOutput({
      type: "single_key",
      signature: mlDsaSigner.sign(new TextEncoder().encode(message)),
      account: new AccountInfo({
        address: mlDsaSigner.accountAddress,
        publicKey: mlDsaSigner.publicKey,
      }),
      message,
    });
    const singleDeserialized =
      await deserializeLegacySignInOutput(singleSerialized);
    expect(singleDeserialized.publicKey).toStrictEqual(mlDsaSigner.publicKey);
    expect(singleDeserialized.message).toBe(message);

    const multiSerialized = serializeLegacySignInOutput({
      type: "multi_key",
      signature: multiKeyAccount.sign(new TextEncoder().encode(message)),
      account: new AccountInfo({
        address: multiKeyAccount.accountAddress,
        publicKey: multiKeyAccount.publicKey,
      }),
      message,
    });
    const multiDeserialized =
      await deserializeLegacySignInOutput(multiSerialized);
    expect(multiDeserialized.publicKey).toStrictEqual(
      multiKeyAccount.publicKey,
    );
    expect(multiDeserialized.message).toBe(message);
  });
});

describe("generateNonce", () => {
  test("should generate a random nonce", () => {
    const found = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const nonce = generateNonce();
      expect(found.has(nonce)).toBe(false);
      found.add(nonce);
    }
  });
});
