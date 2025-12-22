import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { EncryptedPricePredictor, EncryptedPricePredictor__factory } from "../types";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
};

describe("EncryptedPricePredictor", function () {
  let signers: Signers;
  let predictor: EncryptedPricePredictor;
  let contractAddress: string;

  async function encryptPrediction(
    price: number,
    direction: number,
    user: HardhatEthersSigner,
  ): Promise<{ handles: string[]; inputProof: string }> {
    const input = fhevm.createEncryptedInput(contractAddress, user.address);
    input.add64(price);
    input.add8(direction);
    const encrypted = await input.encrypt();
    return { handles: encrypted.handles, inputProof: encrypted.inputProof };
  }

  beforeEach(async function () {
    if (!fhevm.isMock) {
      this.skip();
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1] };

    const factory = (await ethers.getContractFactory(
      "EncryptedPricePredictor",
    )) as EncryptedPricePredictor__factory;
    predictor = (await factory.deploy()) as EncryptedPricePredictor;
    contractAddress = await predictor.getAddress();
  });

  it("records one price per asset per day", async function () {
    await expect(predictor.updatePrice(0, 3_000_00)).to.emit(predictor, "PriceUpdated");
    await expect(predictor.updatePrice(0, 3_100_00)).to.be.revertedWithCustomError(predictor, "PriceAlreadyUpdated");

    await time.increase(24 * 60 * 60 + 1);
    await expect(predictor.updatePrice(0, 3_200_00)).to.emit(predictor, "PriceUpdated");
  });

  it("mints encrypted points when a prediction is correct", async function () {
    await predictor.updatePrice(0, 3_000_00);
    await time.increase(24 * 60 * 60 + 1);

    const stake = ethers.parseEther("1");
    const encrypted = await encryptPrediction(2_900_00, 1, signers.alice);
    await expect(
      predictor
        .connect(signers.alice)
        .submitPrediction(0, encrypted.handles[0], encrypted.handles[1], encrypted.inputProof, { value: stake }),
    ).to.emit(predictor, "PredictionSubmitted");

    await time.increase(24 * 60 * 60 + 1);
    await predictor.updatePrice(0, 3_200_00);

    await expect(predictor.connect(signers.alice).confirmPrediction(0)).to.emit(predictor, "PredictionSettled");

    const storedPrediction = await predictor.getPrediction(signers.alice.address, 0);
    expect(storedPrediction.active).to.eq(false);
    expect(storedPrediction.settled).to.eq(true);

    const encryptedPoints = await predictor.getPoints(signers.alice.address);
    const clearPoints = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedPoints,
      contractAddress,
      signers.alice,
    );
    expect(clearPoints).to.eq(stake);

    const contractBalance = await ethers.provider.getBalance(contractAddress);
    expect(contractBalance).to.eq(0n);
  });

  it("does not add points when a prediction is wrong", async function () {
    await predictor.updatePrice(1, 40_000_00);
    await time.increase(24 * 60 * 60 + 1);

    const stake = ethers.parseEther("0.5");
    const encrypted = await encryptPrediction(42_000_00, 1, signers.alice);

    await predictor
      .connect(signers.alice)
      .submitPrediction(1, encrypted.handles[0], encrypted.handles[1], encrypted.inputProof, { value: stake });

    await time.increase(24 * 60 * 60 + 1);
    await predictor.updatePrice(1, 39_000_00);
    await predictor.connect(signers.alice).confirmPrediction(1);

    const encryptedPoints = await predictor.getPoints(signers.alice.address);
    const clearPoints = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedPoints,
      contractAddress,
      signers.alice,
    );
    expect(clearPoints).to.eq(0n);
  });
});
