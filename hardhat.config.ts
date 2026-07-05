import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";

dotenv.config();

const OPN_TESTNET_RPC_URL = process.env.OPN_TESTNET_RPC_URL || "https://testnet-rpc.iopn.tech";

const config: HardhatUserConfig = {
  solidity: "0.8.19",
  networks: {
    opnTestnet: {
      url: OPN_TESTNET_RPC_URL,
      chainId: 984,
      accounts: process.env.HARDHAT_DEPLOYER_PRIVATE_KEY ? ["0x" + process.env.HARDHAT_DEPLOYER_PRIVATE_KEY] : [],
    },
  },
};

export default config;
