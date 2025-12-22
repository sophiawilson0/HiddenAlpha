import { useState } from 'react';
import { Contract, ethers } from 'ethers';
import { formatEther, isAddress } from 'viem';
import { useAccount, useReadContract, useReadContracts } from 'wagmi';

import {
  CONTRACT_ABI,
  CONTRACT_ADDRESS,
  CONTRACT_CHAIN_ID,
  PRICE_DECIMALS,
  SUPPORTED_ASSETS,
} from '../config/contracts';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { useZamaInstance } from '../hooks/useZamaInstance';
import '../styles/PredictionApp.css';

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const PRICE_SCALE = Math.pow(10, PRICE_DECIMALS);

type DecryptedPrediction = {
  price?: string;
  direction?: string;
  outcome?: string;
};

function formatPriceValue(value?: bigint) {
  if (value === undefined) return '—';
  const priceNumber = Number(value) / PRICE_SCALE;
  return priceNumber.toLocaleString('en-US', {
    minimumFractionDigits: PRICE_DECIMALS,
    maximumFractionDigits: PRICE_DECIMALS,
  });
}

function formatTimestamp(value?: bigint) {
  if (!value) return 'No update yet';
  const date = new Date(Number(value) * 1000);
  return date.toLocaleString();
}

function shortHex(value?: string) {
  if (!value) return '';
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

export function PredictionApp() {
  const { address, chain } = useAccount();
  const signerPromise = useEthersSigner();
  const { instance, isLoading: zamaLoading, error: zamaError } = useZamaInstance();

  const [selectedAsset, setSelectedAsset] = useState<number>(SUPPORTED_ASSETS[0].id);
  const [priceInput, setPriceInput] = useState<string>('3000.00');
  const [stakeInput, setStakeInput] = useState<string>('0.05');
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [customAddress, setCustomAddress] = useState<string>(CONTRACT_ADDRESS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [decryptedPoints, setDecryptedPoints] = useState<string | null>(null);
  const [decryptedPrediction, setDecryptedPrediction] = useState<DecryptedPrediction>({});

  const targetAddress = customAddress || CONTRACT_ADDRESS;
  const validContract = isAddress(targetAddress) && targetAddress !== ZERO_ADDRESS;
  const wrongNetwork = chain ? chain.id !== CONTRACT_CHAIN_ID : false;
  const resolvedAddress = (validContract ? targetAddress : ZERO_ADDRESS) as `0x${string}`;

  const { data: priceData } = useReadContracts({
    contracts: SUPPORTED_ASSETS.map(asset => ({
      address: resolvedAddress,
      abi: CONTRACT_ABI,
      functionName: 'getLatestPrice',
      args: [asset.id],
    })),
    query: { enabled: validContract },
  });

  const { data: predictionData, refetch: refetchPrediction } = useReadContract({
    address: resolvedAddress,
    abi: CONTRACT_ABI,
    functionName: 'getPrediction',
    args: address ? [address, selectedAsset] : undefined,
    query: { enabled: validContract && !!address },
  });

  const { data: pointsData, refetch: refetchPoints } = useReadContract({
    address: resolvedAddress,
    abi: CONTRACT_ABI,
    functionName: 'getPoints',
    args: address ? [address] : undefined,
    query: { enabled: validContract && !!address },
  });

  const handleDecrypt = async (handles: string[]) => {
    if (!instance || !address || !signerPromise || !validContract) {
      throw new Error('Missing encryption setup or contract address');
    }
    const signer = await signerPromise;
    if (!signer) {
      throw new Error('Wallet not connected');
    }

    const keypair = instance.generateKeypair();
    const startTimeStamp = Math.floor(Date.now() / 1000).toString();
    const durationDays = '7';
    const contractAddresses = [targetAddress];
    const eip712 = instance.createEIP712(keypair.publicKey, contractAddresses, startTimeStamp, durationDays);

    const signature = await signer.signTypedData(
      eip712.domain,
      { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
      eip712.message,
    );

    const handlePairs = handles.map(handle => ({ handle, contractAddress: targetAddress }));
    const result = await instance.userDecrypt(
      handlePairs,
      keypair.privateKey,
      keypair.publicKey,
      signature.replace('0x', ''),
      contractAddresses,
      address,
      startTimeStamp,
      durationDays,
    );

    return result as Record<string, string>;
  };

  const submitPrediction = async () => {
    if (!validContract) {
      setStatusMessage('Set a valid Sepolia contract address first.');
      return;
    }
    if (wrongNetwork) {
      setStatusMessage('Switch to Sepolia to continue.');
      return;
    }
    if (!instance || zamaLoading) {
      setStatusMessage('Waiting for Zama encryption to be ready...');
      return;
    }
    if (!address) {
      setStatusMessage('Connect a wallet to submit a prediction.');
      return;
    }

    const scaledPrice = Math.round(parseFloat(priceInput) * PRICE_SCALE);
    if (!Number.isFinite(scaledPrice) || scaledPrice <= 0) {
      setStatusMessage('Enter a price greater than zero.');
      return;
    }

    let stakeWei: bigint;
    try {
      stakeWei = ethers.parseEther(stakeInput || '0');
    } catch {
      setStatusMessage('Enter a valid stake amount in ETH.');
      return;
    }
    if (stakeWei <= 0n) {
      setStatusMessage('Stake must be greater than zero.');
      return;
    }
    if (stakeWei > 18446744073709551615n) {
      setStatusMessage('Stake must stay below 18.4 ETH (uint64 limit).');
      return;
    }

    const signer = await signerPromise;
    if (!signer) {
      setStatusMessage('Wallet not connected.');
      return;
    }

    try {
      setStatusMessage('Encrypting prediction with Zama...');
      const encryptionInput = instance.createEncryptedInput(targetAddress, address);
      encryptionInput.add64(scaledPrice);
      encryptionInput.add8(direction === 'up' ? 1 : 2);
      const encrypted = await encryptionInput.encrypt();

      const contract = new Contract(targetAddress, CONTRACT_ABI, signer);
      setStatusMessage('Submitting transaction...');
      const tx = await contract.submitPrediction(
        selectedAsset,
        encrypted.handles[0],
        encrypted.handles[1],
        encrypted.inputProof,
        { value: stakeWei },
      );
      await tx.wait();
      setStatusMessage('Prediction stored. Confirm it after the next price update.');
      setDecryptedPrediction({});
      await Promise.all([refetchPrediction?.(), refetchPoints?.()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to submit prediction.';
      setStatusMessage(message);
    }
  };

  const confirmPrediction = async () => {
    if (!validContract || !address) {
      setStatusMessage('Connect and set the contract address before confirming.');
      return;
    }
    const signer = await signerPromise;
    if (!signer) {
      setStatusMessage('Wallet not connected.');
      return;
    }

    try {
      setStatusMessage('Confirming prediction...');
      const contract = new Contract(targetAddress, CONTRACT_ABI, signer);
      const tx = await contract.confirmPrediction(selectedAsset);
      await tx.wait();
      setStatusMessage('Prediction settled. Points updated if you were correct.');
      setDecryptedPrediction({});
      await Promise.all([refetchPrediction?.(), refetchPoints?.()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Confirmation failed.';
      setStatusMessage(message);
    }
  };

  const decryptPoints = async () => {
    if (!pointsData || pointsData === ethers.ZeroHash) {
      setDecryptedPoints('0');
      return;
    }
    try {
      setDecrypting(true);
      const handle = pointsData as string;
      const decrypted = await handleDecrypt([handle]);
      setDecryptedPoints(decrypted[handle] ?? '0');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to decrypt points.';
      setStatusMessage(message);
    } finally {
      setDecrypting(false);
    }
  };

  const decryptPrediction = async () => {
    if (!predictionData) {
      setStatusMessage('No prediction to decrypt.');
      return;
    }
    const prediction: any = predictionData;
    const handles: string[] = [
      prediction.encryptedPrice as string,
      prediction.encryptedDirection as string,
      prediction.outcome as string,
    ];

    try {
      setDecrypting(true);
      const decrypted = await handleDecrypt(handles);

      const predictedPriceRaw = decrypted[prediction.encryptedPrice as string];
      const directionRaw = decrypted[prediction.encryptedDirection as string];
      const outcomeRaw = decrypted[prediction.outcome as string];

      const directionText = directionRaw === '1' ? 'Actual price above your target' : 'Actual price below your target';
      const outcomeText = outcomeRaw === '1' ? 'Correct' : 'Incorrect';

      setDecryptedPrediction({
        price: predictedPriceRaw
          ? (Number(predictedPriceRaw) / PRICE_SCALE).toFixed(PRICE_DECIMALS)
          : undefined,
        direction: directionText,
        outcome: outcomeText,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to decrypt prediction.';
      setStatusMessage(message);
    } finally {
      setDecrypting(false);
    }
  };

  const prediction: any = predictionData;
  const activePrediction = prediction && prediction.active;

  return (
    <div className="prediction-shell">
      <div className="hero">
        <div>
          <p className="eyebrow">Encrypted predictions • Zama FHE</p>
          <h1>Predict ETH & BTC at midnight UTC</h1>
          <p className="lede">
            Submit tomorrow&apos;s price target with an encrypted direction, lock ETH as your stake, and confirm after
            the next daily update. Winning predictions mint encrypted points equal to your stake.
          </p>
          <div className="checks">
            <span>Daily price refresh at 00:00 UTC</span>
            <span>Direction 1: higher than target</span>
            <span>Direction 2: lower than target</span>
          </div>
        </div>
        <div className="status-card">
          <div className="status-label">Contract</div>
          <input
            value={customAddress}
            onChange={(e) => setCustomAddress(e.target.value)}
            className="address-input"
            placeholder="Sepolia contract address"
          />
          <div className="status-label">Network</div>
          <div className={`network-pill ${wrongNetwork ? 'warn' : 'ok'}`}>
            {wrongNetwork ? `Switch to Sepolia (chain ${CONTRACT_CHAIN_ID})` : 'Sepolia expected'}
          </div>
          {!validContract && <p className="helper">Enter a deployed contract address to enable reads.</p>}
        </div>
      </div>

      <div className="grid two-col">
        {SUPPORTED_ASSETS.map((asset, idx) => {
          const entry: any = priceData?.[idx]?.result;
          return (
            <div key={asset.id} className="card price-card">
              <div className="card-head">
                <div>
                  <p className="eyebrow">{asset.label}</p>
                  <h3>{formatPriceValue(entry?.clearPrice)}</h3>
                </div>
                <button
                  className={`chip ${selectedAsset === asset.id ? 'chip-active' : ''}`}
                  onClick={() => setSelectedAsset(asset.id)}
                >
                  Use in form
                </button>
              </div>
              <p className="muted">Round {entry?.round ? Number(entry.round) : '—'}</p>
              <p className="muted">Updated {formatTimestamp(entry?.timestamp)}</p>
            </div>
          );
        })}
      </div>

      <div className="grid form-grid">
        <div className="card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Submit prediction</p>
              <h3>{SUPPORTED_ASSETS.find(a => a.id === selectedAsset)?.label} target</h3>
            </div>
            <div className="chip muted-chip">Encrypted inputs</div>
          </div>

          <div className="field">
            <label>Predicted price (USD)</label>
            <input
              type="number"
              step="0.01"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="3000.00"
            />
            <p className="muted">We store the price with {PRICE_DECIMALS} decimal places.</p>
          </div>

          <div className="field inline">
            <div>
              <label>Direction</label>
              <div className="choices">
                <button
                  className={`chip ${direction === 'up' ? 'chip-active' : ''}`}
                  onClick={() => setDirection('up')}
                >
                  1 · Actual price will be higher
                </button>
                <button
                  className={`chip ${direction === 'down' ? 'chip-active' : ''}`}
                  onClick={() => setDirection('down')}
                >
                  2 · Actual price will be lower
                </button>
              </div>
            </div>
            <div>
              <label>Stake (ETH)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={stakeInput}
                onChange={(e) => setStakeInput(e.target.value)}
              />
              <p className="muted">Stake is locked until you confirm the next day.</p>
            </div>
          </div>

          <button className="primary" onClick={submitPrediction} disabled={!validContract || wrongNetwork}>
            {zamaLoading ? 'Preparing Zama...' : 'Encrypt & Submit'}
          </button>
          {statusMessage && <p className="helper">{statusMessage}</p>}
          {zamaError && <p className="helper warn">Zama relayer error: {zamaError}</p>}
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Your position</p>
              <h3>{activePrediction ? 'Waiting for settlement' : 'No open prediction'}</h3>
            </div>
            <div className="chip muted-chip">Encrypted on-chain</div>
          </div>

          {prediction ? (
            <div className="prediction-meta">
              <div>
                <p className="muted">Target round</p>
                <p className="metric">{prediction.targetRound?.toString?.() ?? '—'}</p>
              </div>
              <div>
                <p className="muted">Stake</p>
                <p className="metric">
                  {prediction.stake ? `${parseFloat(formatEther(prediction.stake)).toFixed(4)} ETH` : '—'}
                </p>
              </div>
              <div>
                <p className="muted">Status</p>
                <p className="metric">
                  {prediction.active ? 'Awaiting price update' : prediction.settled ? 'Settled' : 'Idle'}
                </p>
              </div>
            </div>
          ) : (
            <p className="muted">Connect your wallet to load your encrypted prediction.</p>
          )}

          <div className="actions">
            <button
              className="ghost"
              onClick={confirmPrediction}
              disabled={!prediction || !prediction.active || wrongNetwork || !validContract}
            >
              Confirm after daily price posts
            </button>
            <button className="ghost" onClick={decryptPrediction} disabled={!prediction || decrypting}>
              {decrypting ? 'Decrypting...' : 'Decrypt my encrypted fields'}
            </button>
          </div>

          {(decryptedPrediction.price || decryptedPrediction.direction || decryptedPrediction.outcome) && (
            <div className="pill-grid">
              {decryptedPrediction.price && (
                <div className="pill">Predicted price: ${decryptedPrediction.price}</div>
              )}
              {decryptedPrediction.direction && (
                <div className="pill">Direction: {decryptedPrediction.direction}</div>
              )}
              {decryptedPrediction.outcome && <div className="pill">Outcome: {decryptedPrediction.outcome}</div>}
            </div>
          )}
        </div>
      </div>

      <div className="grid two-col">
        <div className="card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Encrypted points</p>
              <h3>{decryptedPoints ?? '—'} pts</h3>
            </div>
            <div className="muted">{shortHex(pointsData as string)}</div>
          </div>
          <p className="muted">
            Points equal your stake on a correct prediction. They stay encrypted; decrypt locally to view balances.
          </p>
          <button className="ghost" onClick={decryptPoints} disabled={!pointsData || decrypting}>
            {decrypting ? 'Decrypting...' : 'Decrypt my points'}
          </button>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <p className="eyebrow">Daily routine</p>
              <h3>How the loop works</h3>
            </div>
          </div>
          <ul className="steps">
            <li>Pick an asset, enter the price you think tomorrow will break, choose direction 1 or 2, and stake ETH.</li>
            <li>Wait for the 00:00 UTC price update (owner posts clear price, contract keeps encrypted version).</li>
            <li>Click confirm; the contract compares encrypted values and refunds your stake while minting points if correct.</li>
            <li>Decrypt your points and your encrypted fields any time through the relayer.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
