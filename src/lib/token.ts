import type { Hex } from "viem";
import artifact from "@/lib/simpleToken.json";

// ../qms-token içindeki SimpleToken'ın derlenmiş hali (solc 0.8.33, optimizer 200 runs)
export const TOKEN_ABI = artifact.abi;
export const TOKEN_BYTECODE = artifact.bytecode as Hex;

// Arayüzün izin verdiği en büyük arz (tam token)
export const MAX_SUPPLY = BigInt("1000000000000000");
