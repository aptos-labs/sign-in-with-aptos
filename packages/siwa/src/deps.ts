type DerivedWalletSolanaModule =
  typeof import("@aptos-labs/derived-wallet-solana");
type DerivedWalletEthereumModule =
  typeof import("@aptos-labs/derived-wallet-ethereum");

export const tryImportDerivedWalletSolana =
  async (): Promise<DerivedWalletSolanaModule | null> => {
    try {
      return await import(
        /* webpackIgnore: true */ /* @vite-ignore */ "@aptos-labs/derived-wallet-solana"
      );
    } catch {
      return null;
    }
  };

export const tryImportDerivedWalletEthereum =
  async (): Promise<DerivedWalletEthereumModule | null> => {
    try {
      return await import(
        /* webpackIgnore: true */ /* @vite-ignore */ "@aptos-labs/derived-wallet-ethereum"
      );
    } catch {
      return null;
    }
  };

// Lazily register optional post-quantum AnyPublicKey / AnySignature variants on demand
// so `@aptos-labs/siwa` keeps `sideEffects: false` and avoids pulling `@noble/post-quantum`
// into bundles that never deserialize ML-DSA-44 or SLH-DSA-SHA2-128s payloads.
export const registerMlDsa44 = async (): Promise<void> => {
  await import("@aptos-labs/ts-sdk/ml-dsa-44");
};

export const registerSlhDsaSha2128s = async (): Promise<void> => {
  await import("@aptos-labs/ts-sdk/slh-dsa-sha2-128s");
};
