import {
  AnyPublicKey,
  AnySignature,
  Deserializer,
  Ed25519PublicKey,
  Ed25519Signature,
  Hex,
  type HexInput,
  MultiEd25519PublicKey,
  MultiEd25519Signature,
  MultiKey,
  MultiKeySignature,
  type PublicKey,
  type Signature,
  SigningScheme,
} from "@aptos-labs/ts-sdk";
import {
  registerMlDsa44,
  registerSlhDsaSha2128s,
  tryImportDerivedWalletEthereum,
  tryImportDerivedWalletSolana,
} from "./deps.js";
import { encodeBase64 } from "./internal.js";

async function deserializeWithPostQuantumSupport<T>(
  bytes: Uint8Array,
  deserialize: (deserializer: Deserializer) => T,
): Promise<T> {
  let mlDsaRegistered = false;
  let slhDsaRegistered = false;

  for (;;) {
    try {
      return deserialize(new Deserializer(bytes));
    } catch (error) {
      if (error instanceof Error) {
        if (
          !mlDsaRegistered &&
          error.message.includes("@aptos-labs/ts-sdk/ml-dsa-44")
        ) {
          mlDsaRegistered = true;
          await registerMlDsa44();
          continue;
        }
        if (
          !slhDsaRegistered &&
          error.message.includes("@aptos-labs/ts-sdk/slh-dsa-sha2-128s")
        ) {
          slhDsaRegistered = true;
          await registerSlhDsaSha2128s();
          continue;
        }
      }
      throw error;
    }
  }
}

/**
 * Check if the scheme is a valid public key scheme
 *
 * @param scheme The scheme to check.
 *
 * @returns True if the scheme is a valid public key scheme, false otherwise.
 */
export const isValidPublicKeyScheme = (
  scheme: string,
): scheme is
  | "ed25519"
  | "multi_ed25519"
  | "single_key"
  | "multi_key"
  | "solana_derived"
  | "ethereum_derived" => {
  return (
    scheme === "ed25519" ||
    scheme === "multi_ed25519" ||
    scheme === "single_key" ||
    scheme === "multi_key" ||
    scheme === "solana_derived" ||
    scheme === "ethereum_derived"
  );
};

/**
 * Get the signing scheme of a public key.
 *
 * @param value The public key or signing scheme to get the scheme of.
 *
 * @returns The signing scheme of the public key.
 */
export async function getSignInPublicKeyScheme(
  value: SigningScheme | PublicKey,
): Promise<string> {
  // If the value is a PublicKey
  if (typeof value === "object") {
    if (Ed25519PublicKey.isInstance(value)) {
      return "ed25519";
    }
    if (AnyPublicKey.isInstance(value)) {
      return "single_key";
    }
    if (MultiKey.isInstance(value)) {
      return "multi_key";
    }
    if (value instanceof MultiEd25519PublicKey) {
      return "multi_ed25519";
    }
    const solanaWallet = await tryImportDerivedWalletSolana();
    if (solanaWallet?.SolanaDerivedPublicKey.isInstance(value)) {
      return "solana_derived";
    }
    const ethereumWallet = await tryImportDerivedWalletEthereum();
    if (ethereumWallet?.EIP1193DerivedPublicKey.isInstance(value)) {
      return "ethereum_derived";
    }
    throw new Error(`Unknown public key type for instance: ${value}`);
  }

  // If the value is a SigningScheme
  switch (value) {
    case SigningScheme.Ed25519:
      return "ed25519";
    case SigningScheme.MultiEd25519:
      return "multi_ed25519";
    case SigningScheme.SingleKey:
      return "single_key";
    case SigningScheme.MultiKey:
      return "multi_key";
    default:
      throw new Error(`Unknown public key type for signing scheme: ${value}`);
  }
}

/**
 * Deserialize a public key from a hex string.
 *
 * @param scheme The signing scheme of the public key.
 * @param value The hex string to deserialize.
 *
 * @returns The deserialized public key.
 */
export async function deserializeSignInPublicKey(
  scheme:
    | SigningScheme
    | "ed25519"
    | "multi_ed25519"
    | "single_key"
    | "multi_key"
    | "solana_derived"
    | "ethereum_derived",
  value: HexInput,
): Promise<PublicKey> {
  const bytes = Hex.fromHexInput(value).toUint8Array();

  if (typeof scheme !== "string") {
    switch (scheme) {
      case SigningScheme.Ed25519:
        return Ed25519PublicKey.deserialize(new Deserializer(bytes));
      case SigningScheme.MultiEd25519:
        return MultiEd25519PublicKey.deserialize(new Deserializer(bytes));
      case SigningScheme.SingleKey:
        return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
          AnyPublicKey.deserialize(deserializer),
        );
      case SigningScheme.MultiKey:
        return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
          MultiKey.deserialize(deserializer),
        );
      default:
        throw new Error(
          `Unknown public key type for signing scheme: ${scheme}`,
        );
    }
  }

  // If the type is a string
  switch (scheme) {
    case "ed25519":
      return Ed25519PublicKey.deserialize(new Deserializer(bytes));
    case "multi_ed25519":
      return MultiEd25519PublicKey.deserialize(new Deserializer(bytes));
    case "single_key":
      return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
        AnyPublicKey.deserialize(deserializer),
      );
    case "multi_key":
      return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
        MultiKey.deserialize(deserializer),
      );
    case "solana_derived": {
      const solanaWallet = await tryImportDerivedWalletSolana();
      if (!solanaWallet) {
        throw new Error("Solana derived public key is not supported");
      }
      return solanaWallet.SolanaDerivedPublicKey.deserialize(
        new Deserializer(bytes),
      );
    }
    case "ethereum_derived": {
      const ethereumWallet = await tryImportDerivedWalletEthereum();
      if (!ethereumWallet) {
        throw new Error("Ethereum derived public key is not supported");
      }
      return ethereumWallet.EIP1193DerivedPublicKey.deserialize(
        new Deserializer(bytes),
      );
    }
    default:
      throw new Error(`Unknown public key type: ${scheme}`);
  }
}

/**
 * Deserialize a signature from a hex string.
 *
 * @param scheme The signing scheme of the signature.
 * @param value The hex string to deserialize.
 *
 * @returns The deserialized signature.
 */
export async function deserializeSignInSignature(
  scheme:
    | SigningScheme
    | "ed25519"
    | "multi_ed25519"
    | "single_key"
    | "multi_key"
    | "solana_derived"
    | "ethereum_derived",
  value: HexInput,
): Promise<Signature> {
  const bytes = Hex.fromHexInput(value).toUint8Array();

  if (typeof scheme !== "string") {
    switch (scheme) {
      case SigningScheme.Ed25519:
        return Ed25519Signature.deserialize(new Deserializer(bytes));
      case SigningScheme.MultiEd25519:
        return MultiEd25519Signature.deserialize(new Deserializer(bytes));
      case SigningScheme.SingleKey:
        return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
          AnySignature.deserialize(deserializer),
        );
      case SigningScheme.MultiKey:
        return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
          MultiKeySignature.deserialize(deserializer),
        );
      default:
        throw new Error(`Unknown signature type for signing scheme: ${scheme}`);
    }
  }
  // If the type is a string
  switch (scheme) {
    case "ed25519":
      return Ed25519Signature.deserialize(new Deserializer(bytes));
    case "multi_ed25519":
      return MultiEd25519Signature.deserialize(new Deserializer(bytes));
    case "single_key":
      return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
        AnySignature.deserialize(deserializer),
      );
    case "multi_key":
      return deserializeWithPostQuantumSupport(bytes, (deserializer) =>
        MultiKeySignature.deserialize(deserializer),
      );
    case "solana_derived":
      return Ed25519Signature.deserialize(new Deserializer(bytes));
    case "ethereum_derived": {
      const ethereumWallet = await tryImportDerivedWalletEthereum();
      if (!ethereumWallet) {
        throw new Error("Ethereum derived signature is not supported");
      }
      return ethereumWallet.EIP1193PersonalSignature.deserialize(
        new Deserializer(bytes),
      );
    }
    default:
      throw new Error(`Unknown signature type: ${scheme}`);
  }
}

/**
 * Generates a random nonce using the `crypto.getRandomValues` API.
 *
 * @returns A random nonce.
 */
export function generateNonce(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return encodeBase64(bytes);
}
