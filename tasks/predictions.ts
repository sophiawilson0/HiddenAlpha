import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

function parseAsset(asset: string): number {
  const lower = asset.toLowerCase();
  if (lower === "eth") return 0;
  if (lower === "btc") return 1;
  throw new Error("asset must be eth or btc");
}

task("task:prediction-address", "Prints the EncryptedPricePredictor address").setAction(
  async function (_taskArguments: TaskArguments, hre) {
    const { deployments } = hre;
    const contract = await deployments.get("EncryptedPricePredictor");
    console.log("EncryptedPricePredictor address is " + contract.address);
  },
);

task("task:update-price", "Owner only: update the daily price for an asset")
  .addParam("asset", "eth or btc")
  .addParam("price", "clear price, stored as uint64 (e.g. 350000 for $3500.00)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const assetId = parseAsset(taskArguments.asset);
    const price = BigInt(taskArguments.price);

    const contractDeployment = await deployments.get("EncryptedPricePredictor");
    const contract = await ethers.getContractAt("EncryptedPricePredictor", contractDeployment.address);

    const tx = await contract.updatePrice(assetId, price);
    console.log(`Updating price for ${taskArguments.asset} with tx ${tx.hash}...`);
    const receipt = await tx.wait();
    console.log(`Status: ${receipt?.status} block: ${receipt?.blockNumber}`);
  });

task("task:latest-price", "Read the latest recorded price for an asset")
  .addParam("asset", "eth or btc")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const assetId = parseAsset(taskArguments.asset);
    const contractDeployment = await deployments.get("EncryptedPricePredictor");
    const contract = await ethers.getContractAt("EncryptedPricePredictor", contractDeployment.address);

    const latest = await contract.getLatestPrice(assetId);
    console.log(
      `${taskArguments.asset.toUpperCase()} round ${latest.round} price=${latest.clearPrice} timestamp=${latest.timestamp}`,
    );
  });

task("task:submit-prediction", "Encrypt and submit a prediction for the next round")
  .addParam("asset", "eth or btc")
  .addParam("price", "predicted price as uint64 (e.g. 352100 for $3521.00)")
  .addParam("direction", "1 means actual price will be greater, 2 means actual price will be lower")
  .addParam("stake", "stake amount in ether, e.g. 0.1")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();

    const assetId = parseAsset(taskArguments.asset);
    const price = Number(taskArguments.price);
    const direction = Number(taskArguments.direction);
    if (direction !== 1 && direction !== 2) {
      throw new Error("direction must be 1 or 2");
    }

    const stake = ethers.parseEther(taskArguments.stake);

    const [signer] = await ethers.getSigners();
    const contractDeployment = await deployments.get("EncryptedPricePredictor");
    const contract = await ethers.getContractAt("EncryptedPricePredictor", contractDeployment.address);

    const input = fhevm.createEncryptedInput(contractDeployment.address, signer.address);
    input.add64(price);
    input.add8(direction);
    const encrypted = await input.encrypt();

    const tx = await contract
      .connect(signer)
      .submitPrediction(assetId, encrypted.handles[0], encrypted.handles[1], encrypted.inputProof, { value: stake });

    console.log(`Submitting prediction tx ${tx.hash}...`);
    const receipt = await tx.wait();
    console.log(`Status: ${receipt?.status} block: ${receipt?.blockNumber}`);
  });

task("task:confirm-prediction", "Confirm and settle the current prediction once price is available")
  .addParam("asset", "eth or btc")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const assetId = parseAsset(taskArguments.asset);

    const contractDeployment = await deployments.get("EncryptedPricePredictor");
    const contract = await ethers.getContractAt("EncryptedPricePredictor", contractDeployment.address);

    const tx = await contract.confirmPrediction(assetId);
    console.log(`Confirm tx ${tx.hash}...`);
    const receipt = await tx.wait();
    console.log(`Status: ${receipt?.status} block: ${receipt?.blockNumber}`);
  });

task("task:points", "Decrypt your encrypted point balance")
  .addOptionalParam("address", "Wallet address; defaults to first signer")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();

    const [signer] = await ethers.getSigners();
    const targetAddress = taskArguments.address ?? signer.address;

    const contractDeployment = await deployments.get("EncryptedPricePredictor");
    const contract = await ethers.getContractAt("EncryptedPricePredictor", contractDeployment.address);

    const encryptedPoints = await contract.getPoints(targetAddress);
    const clearPoints = encryptedPoints === ethers.ZeroHash
      ? 0n
      : await fhevm.userDecryptEuint(FhevmType.euint64, encryptedPoints, contractDeployment.address, signer);

    console.log(`Points for ${targetAddress}: encrypted=${encryptedPoints} clear=${clearPoints}`);
  });
