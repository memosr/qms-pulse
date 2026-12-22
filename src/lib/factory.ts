import { parseAbi } from "viem";

// ../qms-token içindeki TokenFactory (QMS Testnet, blok 195048). Her çağrı yeni bir PulseToken oluşturur.
export const FACTORY_ADDRESS = "0xc0285A3396Fe14EEdf4342b202101eA399864F83" as const;

export const FACTORY_ABI = parseAbi([
  "function createToken(string name, string symbol, uint256 supply) returns (address token)",
  "function totalTokens() view returns (uint256)",
  "function uniqueCreators() view returns (uint256)",
  "event TokenCreated(address indexed creator, address indexed token, string name, string symbol, uint256 supply)",
]);

// Arayüzün izin verdiği en büyük arz (tam token)
export const MAX_SUPPLY = BigInt("1000000000000000");
