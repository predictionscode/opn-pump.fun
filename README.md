# opn-pump.fun — Minimal Meme Token Factory for OPN Chain

This repository contains a minimal, secure, and straightforward implementation of a "pump.fun"-style fair-launch meme token factory for the OPN Chain Testnet (chain id 984).

It includes:
- Solidity contract: contracts/MemeFactory.sol
- Hardhat TypeScript deploy script: scripts/deploy.ts
- React + TypeScript + Vite frontend in frontend/
- Tailwind CSS for styling

Network (OPN Chain Testnet):
- RPC: https://testnet-rpc.iopn.tech
- Chain ID: 984

Quick checklist to get started

1) Clone and install root (hardhat + tooling):

```bash
git checkout -b feature/meme-factory
npm install
```

2) Compile & deploy the contracts to OPN Testnet (you need a private key in HARDHAT_DEPLOYER_PRIVATE_KEY and an RPC node):

```bash
# set env vars
export HARDHAT_DEPLOYER_PRIVATE_KEY="your_private_key_without_0x"
export OPN_TESTNET_RPC_URL="https://testnet-rpc.iopn.tech"

# deploy
npx hardhat run --network opnTestnet scripts/deploy.ts
```

Copy the deployed MemeFactory address from the deploy output.

3) Frontend

Install frontend deps and run dev server:

```bash
cd frontend
npm install
# create .env.local with REACT_APP_FACTORY_ADDRESS set to the deployed address
npm run dev
```

4) Use the app
- Connect your wallet (MetaMask) — the app will prompt to switch to OPN Chain Testnet (chainId 984).
- Launch a token by filling name and symbol.
- Use "Buy" on any launched token to purchase (using native OPN testnet funds).

Security notes
- This is a minimal example and intentionally simplified for clarity.
- The bonding curve calculation is simple: price = basePrice + (totalSupply * priceIncrement). Purchases compute tokens = msg.value / price (integer division). This is approximate and for demonstration only.
- Do not use this code as-is on mainnet without security review and audits.
