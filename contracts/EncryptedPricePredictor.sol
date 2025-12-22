// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {
    FHE,
    ebool,
    euint64,
    euint8,
    externalEuint64,
    externalEuint8
} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title EncryptedPricePredictor
/// @notice Manages encrypted price predictions for ETH and BTC with daily price updates and encrypted points.
contract EncryptedPricePredictor is ZamaEthereumConfig {
    enum Asset {
        ETH,
        BTC
    }

    struct PriceRound {
        uint256 timestamp;
        uint256 round;
        uint64 clearPrice;
        euint64 encryptedPrice;
    }

    struct Prediction {
        euint64 encryptedPrice;
        euint8 encryptedDirection;
        uint256 stake;
        uint256 targetRound;
        bool active;
        bool settled;
        ebool outcome;
    }

    address public owner;

    mapping(uint8 => mapping(uint256 => PriceRound)) private _priceHistory;
    mapping(uint8 => uint256) private _latestRound;
    mapping(uint8 => uint256) private _lastUpdateDay;

    mapping(address => mapping(uint8 => Prediction)) private _predictions;
    mapping(address => euint64) private _points;

    event PriceUpdated(Asset indexed asset, uint256 round, uint64 clearPrice, uint256 timestamp);
    event PredictionSubmitted(address indexed user, Asset indexed asset, uint256 targetRound, uint256 stake);
    event PredictionSettled(address indexed user, Asset indexed asset, uint256 round, uint256 stakeRefunded);
    event PointsUpdated(address indexed user, euint64 newBalance);
    event OwnerUpdated(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error PriceAlreadyUpdated();
    error NoPendingPrediction();
    error PriceNotAvailable();
    error PredictionActive();
    error InvalidStake();

    modifier onlyOwner() {
        if (msg.sender != owner) {
            revert NotOwner();
        }
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid owner");
        emit OwnerUpdated(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Update the clear and encrypted price for an asset, allowed once per UTC day.
    function updatePrice(Asset asset, uint64 clearPrice) external onlyOwner {
        uint8 assetId = uint8(asset);
        uint256 today = block.timestamp / 1 days;
        if (_lastUpdateDay[assetId] == today) {
            revert PriceAlreadyUpdated();
        }

        uint256 newRound = _latestRound[assetId] + 1;
        euint64 encryptedPrice = FHE.asEuint64(clearPrice);

        _priceHistory[assetId][newRound] = PriceRound({
            timestamp: block.timestamp,
            round: newRound,
            clearPrice: clearPrice,
            encryptedPrice: encryptedPrice
        });
        _latestRound[assetId] = newRound;
        _lastUpdateDay[assetId] = today;

        FHE.allowThis(encryptedPrice);

        emit PriceUpdated(asset, newRound, clearPrice, block.timestamp);
    }

    /// @notice Submit an encrypted price prediction with stake for the next price round.
    function submitPrediction(
        Asset asset,
        externalEuint64 encryptedPriceInput,
        externalEuint8 encryptedDirectionInput,
        bytes calldata inputProof
    ) external payable {
        if (msg.value == 0 || msg.value > type(uint64).max) {
            revert InvalidStake();
        }

        uint8 assetId = uint8(asset);
        Prediction storage prediction = _predictions[msg.sender][assetId];
        if (prediction.active) {
            revert PredictionActive();
        }

        euint64 encryptedPrice = FHE.fromExternal(encryptedPriceInput, inputProof);
        euint8 encryptedDirection = FHE.fromExternal(encryptedDirectionInput, inputProof);

        prediction.encryptedPrice = encryptedPrice;
        prediction.encryptedDirection = encryptedDirection;
        prediction.stake = msg.value;
        prediction.targetRound = _latestRound[assetId] + 1;
        prediction.active = true;
        prediction.settled = false;
        prediction.outcome = FHE.asEbool(false);

        FHE.allowThis(prediction.encryptedPrice);
        FHE.allow(prediction.encryptedPrice, msg.sender);
        FHE.allowThis(prediction.encryptedDirection);
        FHE.allow(prediction.encryptedDirection, msg.sender);
        FHE.allowThis(prediction.outcome);
        FHE.allow(prediction.outcome, msg.sender);

        emit PredictionSubmitted(msg.sender, asset, prediction.targetRound, msg.value);
    }

    /// @notice Confirm a pending prediction after the daily price is recorded.
    function confirmPrediction(Asset asset) external {
        uint8 assetId = uint8(asset);
        Prediction storage prediction = _predictions[msg.sender][assetId];

        if (!prediction.active) {
            revert NoPendingPrediction();
        }

        PriceRound storage priceRound = _priceHistory[assetId][prediction.targetRound];
        if (priceRound.timestamp == 0) {
            revert PriceNotAvailable();
        }

        ebool guessedHigher = FHE.eq(prediction.encryptedDirection, FHE.asEuint8(1));
        ebool guessedLower = FHE.eq(prediction.encryptedDirection, FHE.asEuint8(2));

        ebool actualHigher = FHE.gt(priceRound.encryptedPrice, prediction.encryptedPrice);
        ebool actualLower = FHE.lt(priceRound.encryptedPrice, prediction.encryptedPrice);

        ebool winHigher = FHE.and(guessedHigher, actualHigher);
        ebool winLower = FHE.and(guessedLower, actualLower);
        ebool didWin = FHE.or(winHigher, winLower);

        euint64 encryptedStake = FHE.asEuint64(uint64(prediction.stake));
        euint64 updatedPoints = FHE.select(didWin, FHE.add(_points[msg.sender], encryptedStake), _points[msg.sender]);

        _points[msg.sender] = updatedPoints;
        FHE.allowThis(updatedPoints);
        FHE.allow(updatedPoints, msg.sender);

        prediction.active = false;
        prediction.settled = true;
        prediction.outcome = didWin;
        FHE.allowThis(prediction.outcome);
        FHE.allow(prediction.outcome, msg.sender);

        uint256 refundAmount = prediction.stake;
        prediction.stake = 0;

        (bool success, ) = msg.sender.call{value: refundAmount}("");
        require(success, "Refund failed");

        emit PredictionSettled(msg.sender, asset, priceRound.round, refundAmount);
        emit PointsUpdated(msg.sender, updatedPoints);
    }

    /// @notice Latest recorded price data for an asset.
    function getLatestPrice(Asset asset) external view returns (PriceRound memory) {
        uint8 assetId = uint8(asset);
        uint256 round = _latestRound[assetId];
        return _priceHistory[assetId][round];
    }

    /// @notice Retrieve price data for a specific round.
    function getPrice(Asset asset, uint256 round) external view returns (PriceRound memory) {
        return _priceHistory[uint8(asset)][round];
    }

    /// @notice Get the current prediction for a user/asset pair.
    function getPrediction(address user, Asset asset) external view returns (Prediction memory) {
        return _predictions[user][uint8(asset)];
    }

    /// @notice Encrypted points balance for a user.
    function getPoints(address user) external view returns (euint64) {
        return _points[user];
    }

    /// @notice Latest round index for an asset.
    function latestRound(Asset asset) external view returns (uint256) {
        return _latestRound[uint8(asset)];
    }

    /// @notice Last UTC day when a price was posted for an asset.
    function lastUpdateDay(Asset asset) external view returns (uint256) {
        return _lastUpdateDay[uint8(asset)];
    }
}
