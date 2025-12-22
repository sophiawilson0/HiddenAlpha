import type { Abi } from "viem";

export const CONTRACT_ADDRESS = "0x43E66CcaAf723BE9830fD4ceD5D01E748D784cb7";
export const CONTRACT_CHAIN_ID = 11155111;
export const PRICE_DECIMALS = 2;

export const CONTRACT_ABI = [
  {
    inputs: [],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  {
    inputs: [],
    name: "InvalidStake",
    type: "error",
  },
  {
    inputs: [],
    name: "NoPendingPrediction",
    type: "error",
  },
  {
    inputs: [],
    name: "NotOwner",
    type: "error",
  },
  {
    inputs: [],
    name: "PredictionActive",
    type: "error",
  },
  {
    inputs: [],
    name: "PriceAlreadyUpdated",
    type: "error",
  },
  {
    inputs: [],
    name: "PriceNotAvailable",
    type: "error",
  },
  {
    inputs: [],
    name: "ZamaProtocolUnsupported",
    type: "error",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "previousOwner",
        type: "address",
      },
      {
        indexed: true,
        internalType: "address",
        name: "newOwner",
        type: "address",
      },
    ],
    name: "OwnerUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "user",
        type: "address",
      },
      {
        indexed: false,
        internalType: "euint64",
        name: "newBalance",
        type: "bytes32",
      },
    ],
    name: "PointsUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "user",
        type: "address",
      },
      {
        indexed: true,
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "round",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "stakeRefunded",
        type: "uint256",
      },
    ],
    name: "PredictionSettled",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "address",
        name: "user",
        type: "address",
      },
      {
        indexed: true,
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "targetRound",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "stake",
        type: "uint256",
      },
    ],
    name: "PredictionSubmitted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      {
        indexed: true,
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "round",
        type: "uint256",
      },
      {
        indexed: false,
        internalType: "uint64",
        name: "clearPrice",
        type: "uint64",
      },
      {
        indexed: false,
        internalType: "uint256",
        name: "timestamp",
        type: "uint256",
      },
    ],
    name: "PriceUpdated",
    type: "event",
  },
  {
    inputs: [],
    name: "confidentialProtocolId",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
    ],
    name: "confirmPrediction",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
    ],
    name: "getLatestPrice",
    outputs: [
      {
        components: [
          {
            internalType: "uint256",
            name: "timestamp",
            type: "uint256",
          },
          {
            internalType: "uint256",
            name: "round",
            type: "uint256",
          },
          {
            internalType: "uint64",
            name: "clearPrice",
            type: "uint64",
          },
          {
            internalType: "euint64",
            name: "encryptedPrice",
            type: "bytes32",
          },
        ],
        internalType: "struct EncryptedPricePredictor.PriceRound",
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "user",
        type: "address",
      },
    ],
    name: "getPoints",
    outputs: [
      {
        internalType: "euint64",
        name: "",
        type: "bytes32",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "user",
        type: "address",
      },
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
    ],
    name: "getPrediction",
    outputs: [
      {
        components: [
          {
            internalType: "euint64",
            name: "encryptedPrice",
            type: "bytes32",
          },
          {
            internalType: "euint8",
            name: "encryptedDirection",
            type: "bytes32",
          },
          {
            internalType: "uint256",
            name: "stake",
            type: "uint256",
          },
          {
            internalType: "uint256",
            name: "targetRound",
            type: "uint256",
          },
          {
            internalType: "bool",
            name: "active",
            type: "bool",
          },
          {
            internalType: "bool",
            name: "settled",
            type: "bool",
          },
          {
            internalType: "ebool",
            name: "outcome",
            type: "bytes32",
          },
        ],
        internalType: "struct EncryptedPricePredictor.Prediction",
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
      {
        internalType: "uint256",
        name: "round",
        type: "uint256",
      },
    ],
    name: "getPrice",
    outputs: [
      {
        components: [
          {
            internalType: "uint256",
            name: "timestamp",
            type: "uint256",
          },
          {
            internalType: "uint256",
            name: "round",
            type: "uint256",
          },
          {
            internalType: "uint64",
            name: "clearPrice",
            type: "uint64",
          },
          {
            internalType: "euint64",
            name: "encryptedPrice",
            type: "bytes32",
          },
        ],
        internalType: "struct EncryptedPricePredictor.PriceRound",
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
    ],
    name: "lastUpdateDay",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
    ],
    name: "latestRound",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "owner",
    outputs: [
      {
        internalType: "address",
        name: "",
        type: "address",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
      {
        internalType: "externalEuint64",
        name: "encryptedPriceInput",
        type: "bytes32",
      },
      {
        internalType: "externalEuint8",
        name: "encryptedDirectionInput",
        type: "bytes32",
      },
      {
        internalType: "bytes",
        name: "inputProof",
        type: "bytes",
      },
    ],
    name: "submitPrediction",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "address",
        name: "newOwner",
        type: "address",
      },
    ],
    name: "transferOwnership",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      {
        internalType: "enum EncryptedPricePredictor.Asset",
        name: "asset",
        type: "uint8",
      },
      {
        internalType: "uint64",
        name: "clearPrice",
        type: "uint64",
      },
    ],
    name: "updatePrice",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const satisfies Abi;

export const SUPPORTED_ASSETS = [
  { id: 0, symbol: "ETH", label: "Ethereum" },
  { id: 1, symbol: "BTC", label: "Bitcoin" },
];
