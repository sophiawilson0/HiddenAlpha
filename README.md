# Encrypted Price Predictor

Private, daily ETH and BTC price prediction markets secured by Zama Fully Homomorphic Encryption (FHE). Prices are posted once per UTC day, users submit encrypted targets and directions (1 = higher than target, 2 = lower), stake ETH, and earn encrypted points equal to their stake when correct.

## Overview
This project delivers a minimal, privacy-preserving prediction flow for two assets (ETH and BTC). It combines on-chain transparency with encrypted user inputs, so the system can verify outcomes without exposing individual predictions or point balances. The daily cadence keeps the oracle and confirmation logic simple while ensuring a consistent, predictable rhythm for users and operators.

## Problem Statement
Traditional on-chain prediction products often expose user inputs (price targets, directions, or stake sizes). This creates multiple issues:
- Predictors leak alpha to the public.
- Other users can copy or front-run predictions.
- The operator can see all user targets.
- On-chain history makes private strategies permanently visible.

## Solution
This project uses Zama FHE to encrypt all user predictions and point balances while keeping the system fully verifiable. The on-chain logic only works with encrypted values, and users can decrypt their own data through the Zama relayer. Predictions remain private while still being provably checked against a public daily price.

## Advantages
- **Privacy-first**: predictions, direction, and points are encrypted end-to-end.
- **Simple incentives**: correct predictions earn points equal to the ETH stake.
- **Verifiable outcomes**: daily price posts are public; results are deterministic.
- **Minimal surface area**: only two assets and a daily cadence to reduce complexity.
- **Clear UX**: predict today, confirm tomorrow, claim points.
- **Chain transparency**: all state transitions and price posts are on-chain.

## How It Works (Daily Flow)
1. **Price update at UTC 00:00**: an operator posts the daily ETH and BTC prices.
2. **Prediction submission**: users encrypt a target price and direction, then stake ETH.
3. **Price recording**: the contract records daily prices for each asset.
4. **User confirmation (next day)**: users confirm their prediction after the daily price lands.
5. **Points credit**: if correct, the user receives encrypted points equal to the stake.

## Core Features
- Encrypted prediction price and direction (1 = higher, 2 = lower).
- Encrypted per-user points ledger.
- Fixed daily price updates at UTC midnight.
- ETH staking and points matching on successful predictions.
- Read-only views for public prices and rounds.
- Zama relayer integration to decrypt personal state.

## Architecture
- **Smart contract**: Stores encrypted predictions and points; records daily price updates.
- **Tasks**: Hardhat tasks to update prices, submit predictions, confirm outcomes, and decrypt points.
- **Frontend**: Vite + React app that reads with viem and writes with ethers.
- **Relayer**: Zama relayer handles decryption for user-specific data.

## Tech Stack
- **Solidity + Hardhat**: contract development, testing, and deployment.
- **Zama FHE**: encrypted values and on-chain verification.
- **TypeScript**: tasks, deploy scripts, and frontend.
- **React + Vite**: frontend UI.
- **viem (read)**: fast contract reads.
- **ethers (write)**: encrypted writes and transactions.
- **rainbow**: wallet connection layer.
- **No Tailwind CSS**: styling is custom and framework-free.

## Privacy Model
- User predictions and points are encrypted on submission.
- Only the user can decrypt their own values through the relayer.
- The contract never stores plaintext predictions or point balances.
- Public price updates remain readable for transparency and verification.

## Smart Contract Notes
- Supports two assets: ETH and BTC.
- Daily price updates are stored per asset with a UTC day index.
- Prediction correctness is evaluated against the recorded daily price.
- Points are minted as encrypted balances when predictions are correct.
- View methods avoid dependence on caller-specific state.

## Repository Layout
- `contracts/EncryptedPricePredictor.sol` — core contract with encrypted prices, predictions, and points.
- `deploy/deploy.ts` — Hardhat Deploy script.
- `tasks/predictions.ts` — CLI helpers for updating prices, submitting predictions, confirming, and decrypting points.
- `frontend/` — Vite + React app (reads via viem, writes via ethers).

## Prerequisites
- Node.js 20+
- An Infura Sepolia endpoint and a funded deployer private key in `.env`:
  - `INFURA_API_KEY`
  - `PRIVATE_KEY`
  - `ETHERSCAN_API_KEY` (optional for verification)

## Contracts
Install dependencies and run tests:
```bash
npm install
npm test
```

Local deployment (saves ABI under `deployments/hardhat`):
```bash
npx hardhat deploy --network hardhat --write true
```

Sepolia deployment (requires the env vars above):
```bash
npx hardhat deploy --network sepolia --write true
```

Useful tasks:
```bash
npx hardhat task:prediction-address --network sepolia
npx hardhat task:update-price --asset eth --price 320000 --network sepolia
npx hardhat task:submit-prediction --asset eth --price 319000 --direction 1 --stake 0.1 --network sepolia
npx hardhat task:confirm-prediction --asset eth --network sepolia
npx hardhat task:points --network sepolia
```

## Frontend
```bash
cd frontend
npm install
npm run dev   # for development
npm run build # for production build
```

The frontend ABI comes from `deployments/<network>/EncryptedPricePredictor.json` (copied into `src/config/contracts.ts`). Update `CONTRACT_ADDRESS` there with the Sepolia deployment address once available. The app blocks writes when the contract address is not set or the wallet is on the wrong network.

Key flows:
- View the latest ETH/BTC clear prices and rounds.
- Encrypt and submit a price + direction stake (ethers for writes).
- Confirm after the daily price lands; stake is refunded and points are added when correct.
- Decrypt personal points and encrypted prediction fields through the Zama relayer.

## Operational Responsibilities
- Post daily prices at UTC 00:00 for ETH and BTC.
- Maintain relayer availability for user decryptions.
- Keep contract addresses and ABI synchronized with frontend config.

## Risks and Limitations
- The system depends on timely daily price updates by an operator.
- Network congestion may delay confirmation windows for users.
- The privacy model relies on correct relayer behavior and key management.

## Future Roadmap
- Multi-round prediction history in the UI.
- Automated price feeds with on-chain verification.
- Additional assets and configurable prediction windows.
- Leaderboards based on encrypted points.
- Gas optimizations and batched confirmations.
- Improved analytics and encrypted aggregate statistics.

## License
See `LICENSE`.
