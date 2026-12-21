import { createPublicClient, http } from "viem";
import { qmsTestnet } from "viem/chains";

// Doğrudan QMS RPC (CORS açık): cüzdan hangi ağda olursa olsun QMS Testnet'i okur
export const qmsRpc = createPublicClient({ chain: qmsTestnet, transport: http() });
