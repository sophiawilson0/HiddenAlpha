import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { sepolia } from 'wagmi/chains';

export const config = getDefaultConfig({
  appName: 'Encrypted Price Predictor',
  projectId: '1f70e7b2f3e74d2e9d4e9b8f1f0c0a9d',
  chains: [sepolia],
  ssr: false,
});
