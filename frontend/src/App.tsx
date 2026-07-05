import React, { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import factoryAbi from './abi/MemeFactory.json';

const OPN_CHAIN_ID = 984;
const OPN_CHAIN_ID_HEX = '0x3D8'; // 984
const OPN_RPC = 'https://testnet-rpc.iopn.tech';

// Put the deployed factory address into .env.local as REACT_APP_FACTORY_ADDRESS
const FACTORY_ADDRESS = import.meta.env.VITE_FACTORY_ADDRESS || '';

export default function App() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<any>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [factoryContract, setFactoryContract] = useState<any>(null);
  const [tokens, setTokens] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [buyAmounts, setBuyAmounts] = useState<Record<string,string>>({});

  useEffect(()=>{
    if (FACTORY_ADDRESS && provider) {
      const signerLocal = provider.getSigner();
      setSigner(signerLocal);
      const c = new ethers.Contract(FACTORY_ADDRESS, factoryAbi as any, signerLocal);
      setFactoryContract(c);
    }
  }, [FACTORY_ADDRESS, provider]);

  async function connectWallet() {
    if (!(window as any).ethereum) {
      alert('Please install MetaMask or a compatible wallet');
      return;
    }

    const eth = (window as any).ethereum;
    try {
      const accounts = await eth.request({ method: 'eth_requestAccounts' });
      setAccount(accounts[0]);
      const _provider = new ethers.BrowserProvider(eth);
      setProvider(_provider);

      // ensure network
      const chainId = await _provider.send('eth_chainId', []);
      if (chainId !== OPN_CHAIN_ID_HEX) {
        try {
          await _provider.send('wallet_switchEthereumChain', [{ chainId: OPN_CHAIN_ID_HEX }]);
        } catch (switchError:any) {
          // try to add chain
          if (switchError?.code === 4902) {
            await _provider.send('wallet_addEthereumChain', [{
              chainId: OPN_CHAIN_ID_HEX,
              chainName: 'OPN Chain Testnet',
              nativeCurrency: { name: 'OPN', symbol: 'OPN', decimals: 18 },
              rpcUrls: [OPN_RPC],
              blockExplorerUrls: []
            }]);
          }
        }
      }

    } catch (err) {
      console.error(err);
    }
  }

  async function launchToken() {
    if (!factoryContract) return alert('Factory not configured. Set VITE_FACTORY_ADDRESS');
    if (!name || !symbol) return alert('Enter name and symbol');
    try {
      const tx = await factoryContract.launchToken(name, symbol);
      await tx.wait();
      alert('Token launched — refresh the list');
      fetchTokens();
    } catch (e:any) {
      console.error(e);
      alert('Error launching');
    }
  }

  async function fetchTokens() {
    if (!factoryContract) return;
    try {
      const addresses = await factoryContract.getTokens();
      const list = [];
      for (const addr of addresses) {
        const info = await factoryContract.tokenInfo(addr);
        // info: tokenAddress, fundsRaised, basePrice, priceIncrement, threshold, locked
        // fetch symbol & name via ERC20
        const tokenContract = new ethers.Contract(addr, ["function name() view returns (string)", "function symbol() view returns (string)", "function totalSupply() view returns (uint256)", "function decimals() view returns (uint8)"], provider || undefined);
        const [name, symbol, totalSupply, decimals] = await Promise.all([
          tokenContract.name(), tokenContract.symbol(), tokenContract.totalSupply(), tokenContract.decimals()
        ]);
        list.push({ address: addr, name, symbol, totalSupply: totalSupply.toString(), decimals, info });
      }
      setTokens(list);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(()=>{
    // try to load tokens if factory address present
    if (FACTORY_ADDRESS && provider) fetchTokens();
  }, [factoryContract, provider]);

  async function buy(tokenAddr:string) {
    const amountStr = buyAmounts[tokenAddr] || '0';
    const amountWei = ethers.parseEther(amountStr || '0');
    if (!amountWei || amountWei <= 0) return alert('Enter amount in OPN');
    if (!provider) return alert('Connect wallet');
    const signerLocal = provider.getSigner();
    const contract = new ethers.Contract(FACTORY_ADDRESS, factoryAbi as any, signerLocal);
    try {
      const tx = await contract.buyTokens(tokenAddr, { value: amountWei });
      await tx.wait();
      alert('Purchase complete');
      fetchTokens();
    } catch (e:any) {
      console.error(e);
      alert('Error buying tokens: ' + (e?.message || e));
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <header className="flex items-center justify-between py-6">
          <h1 className="text-2xl font-bold">opn-pump.fun — Minimal Demo</h1>
          <div>
            {account ? (
              <div className="text-sm">Connected: {account}</div>
            ) : (
              <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={connectWallet}>Connect Wallet</button>
            )}
          </div>
        </header>

        <section className="bg-white rounded shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-2">Launch a Coin</h2>
          <div className="flex gap-3">
            <input className="border p-2 flex-1" placeholder="Token Name" value={name} onChange={e=>setName(e.target.value)} />
            <input className="border p-2 w-32" placeholder="SYMB" value={symbol} onChange={e=>setSymbol(e.target.value)} />
            <button className="px-4 py-2 bg-green-600 text-white rounded" onClick={launchToken}>Launch</button>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">Live Tokens</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tokens.length === 0 && (<div className="p-4 bg-white rounded shadow">No tokens yet. Launch one!</div>)}
            {tokens.map(t => {
              const funds = ethers.formatEther(t.info.fundsRaised);
              const threshold = ethers.formatEther(t.info.threshold);
              const progress = Math.min(100, Math.floor((parseFloat(funds) / parseFloat(threshold || '1')) * 100));
              return (
                <div key={t.address} className="p-4 bg-white rounded shadow">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-bold">{t.name} ({t.symbol})</div>
                      <div className="text-xs text-gray-500">{t.address}</div>
                    </div>
                    <div className="text-sm">Raised: {funds} / {threshold} OPN</div>
                  </div>
                  <div className="w-full bg-gray-100 rounded h-3 mt-3 overflow-hidden">
                    <div className="bg-blue-500 h-3" style={{width: `${progress}%`}}></div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input className="border p-2 flex-1" placeholder="Amount (OPN)" value={buyAmounts[t.address] || ''} onChange={e=>setBuyAmounts({...buyAmounts, [t.address]: e.target.value})} />
                    <button className="px-3 py-2 bg-indigo-600 text-white rounded" onClick={()=>buy(t.address)}>Buy</button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

      </div>
    </div>
  )
}
