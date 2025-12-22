import { ConnectButton } from '@rainbow-me/rainbowkit';
import { CONTRACT_CHAIN_ID } from '../config/contracts';
import '../styles/Header.css';

export function Header() {
  return (
    <header className="header">
      <div className="header-content">
        <div className="brand">
          <div className="brand-mark">FHE</div>
          <div>
            <p className="brand-title">Encrypted Price Arena</p>
            <p className="brand-subtitle">Daily ETH & BTC predictions secured by Zama</p>
          </div>
        </div>
        <div className="header-actions">
          <div className="chain-pill">Sepolia · Chain {CONTRACT_CHAIN_ID}</div>
          <ConnectButton chainStatus="name" />
        </div>
      </div>
    </header>
  );
}
