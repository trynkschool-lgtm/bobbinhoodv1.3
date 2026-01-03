import React, { useState, useEffect, useCallback, useRef } from 'react';

// API Keys
const ALPHA_VANTAGE_KEY = 'HDUU85O77C4Q3WRU';
const FINNHUB_KEY = 'd5aakg9r01qn2tat1mb0d5aakg9r01qn2tat1mbg';

// Initial stock symbols
const STOCK_SYMBOLS = [
  'AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 
  'META', 'NVDA', 'AMD', 'NFLX', 'DIS',
  'PYPL', 'INTC', 'CSCO', 'ADBE', 'CRM',
  'ORCL', 'IBM', 'QCOM', 'TXN', 'AVGO'
];

// Company names lookup
const COMPANY_NAMES = {
  AAPL: 'Apple Inc.', GOOGL: 'Alphabet Inc.', MSFT: 'Microsoft Corp.',
  AMZN: 'Amazon.com Inc.', TSLA: 'Tesla Inc.', META: 'Meta Platforms',
  NVDA: 'NVIDIA Corp.', AMD: 'Advanced Micro Devices', NFLX: 'Netflix Inc.',
  DIS: 'Walt Disney Co.', PYPL: 'PayPal Holdings', INTC: 'Intel Corp.',
  CSCO: 'Cisco Systems', ADBE: 'Adobe Inc.', CRM: 'Salesforce Inc.',
  ORCL: 'Oracle Corp.', IBM: 'IBM Corp.', QCOM: 'Qualcomm Inc.',
  TXN: 'Texas Instruments', AVGO: 'Broadcom Inc.'
};

// Generate fallback historical data
const generateHistoricalData = (basePrice, days = 30) => {
  const data = [];
  let price = basePrice * 0.9;
  for (let i = days; i >= 0; i--) {
    price = price + (Math.random() - 0.48) * (basePrice * 0.02);
    price = Math.max(price, basePrice * 0.7);
    data.push({
      date: new Date(Date.now() - i * 24 * 60 * 60 * 1000).toLocaleDateString(),
      price: parseFloat(price.toFixed(2))
    });
  }
  return data;
};

// Simple Line Chart Component
const LineChart = ({ data, color, height = 100 }) => {
  if (!data || data.length === 0) return null;
  
  const prices = data.map(d => d.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  
  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 100;
    const y = 100 - ((d.price - min) / range) * 100;
    return `${x},${y}`;
  }).join(' ');
  
  const gradientId = `gradient-${color.replace('#', '')}-${Math.random().toString(36).substr(2, 9)}`;
  
  return (
    <div className="w-full" style={{ height }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          points={`0,100 ${points} 100,100`}
          fill={`url(#${gradientId})`}
        />
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
};

// Swipeable Position Card Component
const SwipeableCard = ({ children, onDelete, deleteLabel = "Delete" }) => {
  const [startX, setStartX] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const cardRef = useRef(null);

  const handleTouchStart = (e) => {
    setStartX(e.touches[0].clientX);
    setIsSwiping(true);
  };

  const handleTouchMove = (e) => {
    if (!isSwiping) return;
    const currentX = e.touches[0].clientX;
    const diff = startX - currentX;
    if (diff > 0) {
      setOffsetX(Math.min(diff, 100));
    } else {
      setOffsetX(0);
    }
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    if (offsetX > 60) {
      setOffsetX(100);
    } else {
      setOffsetX(0);
    }
  };

  const handleDelete = () => {
    setOffsetX(200);
    setTimeout(onDelete, 200);
  };

  return (
    <div className="relative overflow-hidden mb-3 rounded-xl">
      {/* Delete button behind */}
      <div 
        className="absolute right-0 top-0 bottom-0 flex items-center justify-center px-6 font-bold text-white"
        style={{ backgroundColor: '#EF4444', width: '100px' }}
        onClick={handleDelete}
      >
        {deleteLabel}
      </div>
      
      {/* Card content */}
      <div
        ref={cardRef}
        className="relative transition-transform"
        style={{ transform: `translateX(-${offsetX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {children}
      </div>
    </div>
  );
};

// What If Calculator Component
const WhatIfCalculator = ({ onAddToPortfolio, darkMode }) => {
  const [symbol, setSymbol] = useState('');
  const [customSymbol, setCustomSymbol] = useState('');
  const [shares, setShares] = useState('');
  const [dateBought, setDateBought] = useState('');
  const [historicalPrice, setHistoricalPrice] = useState(null);
  const [currentPrice, setCurrentPrice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  
  const popularSymbols = ['AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 'NVDA'];
  const activeSymbol = customSymbol.toUpperCase() || symbol;

  const bgCard = darkMode ? '#6B4D8A' : '#E8DFF5';
  const bgInput = darkMode ? '#9163A8' : '#F5EEFA';
  const textPrimary = darkMode ? '#FFFFFF' : '#2D1B4E';
  const textSecondary = darkMode ? '#D4B8E0' : '#6B4D8A';

  // Fetch current price from Finnhub
  const fetchCurrentPrice = async (sym) => {
    try {
      const response = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${sym}&token=${FINNHUB_KEY}`
      );
      const data = await response.json();
      if (data && data.c) {
        return data.c;
      }
    } catch (err) {
      console.error('Finnhub error:', err);
    }
    return null;
  };

  // Fetch historical price from Alpha Vantage
  const fetchHistoricalPrice = async () => {
    if (!activeSymbol || !dateBought) return;
    
    setLoading(true);
    setError('');
    setResult(null);
    
    try {
      // Get historical data from Alpha Vantage
      const response = await fetch(
        `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${activeSymbol}&outputsize=full&apikey=${ALPHA_VANTAGE_KEY}`
      );
      const data = await response.json();
      
      if (data['Error Message']) {
        setError('Invalid symbol. Please check and try again.');
        setLoading(false);
        return;
      }
      
      if (data['Note']) {
        setError('API rate limit reached. Wait 1 minute (5 calls/min free).');
        setLoading(false);
        return;
      }
      
      const timeSeries = data['Time Series (Daily)'];
      if (!timeSeries) {
        setError('Could not fetch historical data.');
        setLoading(false);
        return;
      }
      
      // Find price for selected date
      let priceData = timeSeries[dateBought];
      if (!priceData) {
        const dates = Object.keys(timeSeries).sort().reverse();
        const nearestDate = dates.find(d => d <= dateBought);
        if (nearestDate) {
          priceData = timeSeries[nearestDate];
        }
      }
      
      if (priceData) {
        const histPrice = parseFloat(priceData['4. close']);
        setHistoricalPrice(histPrice);
        
        // Get real-time current price from Finnhub
        const realTimePrice = await fetchCurrentPrice(activeSymbol);
        if (realTimePrice) {
          setCurrentPrice(realTimePrice);
        } else {
          // Fallback to most recent Alpha Vantage price
          const mostRecentDate = Object.keys(timeSeries).sort().reverse()[0];
          setCurrentPrice(parseFloat(timeSeries[mostRecentDate]['4. close']));
        }
      } else {
        setError('No data available for this date.');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
    
    setLoading(false);
  };

  // Calculate results
  useEffect(() => {
    if (historicalPrice && currentPrice && shares && parseFloat(shares) > 0) {
      const shareCount = parseFloat(shares);
      const totalInvested = historicalPrice * shareCount;
      const currentValue = currentPrice * shareCount;
      const gain = currentValue - totalInvested;
      const gainPercent = (gain / totalInvested) * 100;
      
      const daysBetween = Math.floor((new Date() - new Date(dateBought)) / (1000 * 60 * 60 * 24));
      const annualizedReturn = daysBetween > 0 ? (Math.pow(currentValue / totalInvested, 365 / daysBetween) - 1) * 100 : 0;
      
      setResult({
        symbol: activeSymbol,
        shares: shareCount,
        historicalPrice,
        currentPrice,
        totalInvested,
        currentValue,
        gain,
        gainPercent,
        daysBetween,
        annualizedReturn,
        dateBought
      });
    } else {
      setResult(null);
    }
  }, [historicalPrice, currentPrice, shares, activeSymbol, dateBought]);

  const handleAddToPortfolio = () => {
    if (result) {
      onAddToPortfolio({
        symbol: result.symbol,
        shares: result.shares,
        avgCost: result.historicalPrice,
        dateBought: result.dateBought,
        currentPrice: result.currentPrice,
        isWhatIf: true
      });
      setSymbol('');
      setCustomSymbol('');
      setShares('');
      setDateBought('');
      setHistoricalPrice(null);
      setCurrentPrice(null);
      setResult(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-black mb-2" style={{ color: textPrimary }}>📊 What If Calculator</h2>
        <p style={{ color: textSecondary }}>See what your investment would be worth today</p>
      </div>

      {/* Stock Selection */}
      <div className="rounded-2xl p-4 shadow-lg" style={{ backgroundColor: bgCard }}>
        <label className="text-sm mb-2 block font-medium" style={{ color: textSecondary }}>
          📈 Stock Symbol
        </label>
        <div className="flex gap-2 mb-3 flex-wrap">
          {popularSymbols.map(sym => (
            <button
              key={sym}
              onClick={() => { setSymbol(sym); setCustomSymbol(''); }}
              className="px-3 py-1 rounded-lg text-sm font-bold transition-all"
              style={{ 
                backgroundColor: symbol === sym ? '#B487C3' : bgInput,
                color: symbol === sym ? 'white' : textPrimary
              }}
            >
              {sym}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={customSymbol}
          onChange={(e) => { setCustomSymbol(e.target.value.toUpperCase()); setSymbol(''); }}
          placeholder="Or type any symbol..."
          className="w-full p-3 rounded-xl font-medium focus:outline-none"
          style={{ backgroundColor: bgInput, color: textPrimary }}
        />
        {activeSymbol && (
          <p className="mt-2 text-sm" style={{ color: textSecondary }}>
            Selected: <span className="font-bold" style={{ color: textPrimary }}>{activeSymbol}</span>
          </p>
        )}
      </div>

      {/* Date Selection */}
      <div className="rounded-2xl p-4 shadow-lg" style={{ backgroundColor: bgCard }}>
        <label className="text-sm mb-2 block font-medium" style={{ color: textSecondary }}>
          📅 Purchase Date
        </label>
        <input
          type="date"
          value={dateBought}
          onChange={(e) => setDateBought(e.target.value)}
          max={new Date().toISOString().split('T')[0]}
          className="w-full p-3 rounded-xl font-medium focus:outline-none"
          style={{ backgroundColor: bgInput, color: textPrimary }}
        />
      </div>

      {/* Shares Input */}
      <div className="rounded-2xl p-4 shadow-lg" style={{ backgroundColor: bgCard }}>
        <label className="text-sm mb-2 block font-medium" style={{ color: textSecondary }}>
          🔢 Number of Shares
        </label>
        <input
          type="number"
          step="0.0001"
          min="0"
          value={shares}
          onChange={(e) => setShares(e.target.value)}
          placeholder="Enter shares..."
          className="w-full p-3 rounded-xl font-bold focus:outline-none text-2xl"
          style={{ backgroundColor: bgInput, color: textPrimary }}
        />
        <div className="flex gap-2 mt-3">
          {[1, 5, 10, 50, 100].map(num => (
            <button
              key={num}
              onClick={() => setShares(num.toString())}
              className="flex-1 py-2 rounded-lg text-sm font-bold transition-all"
              style={{ 
                backgroundColor: shares === num.toString() ? '#B487C3' : bgInput,
                color: shares === num.toString() ? 'white' : textPrimary
              }}
            >
              {num}
            </button>
          ))}
        </div>
      </div>

      {/* Calculate Button */}
      <button
        onClick={fetchHistoricalPrice}
        disabled={!activeSymbol || !dateBought || !shares || loading}
        className="w-full py-4 rounded-full font-bold text-white transition-all disabled:opacity-50"
        style={{ backgroundColor: '#B487C3', boxShadow: '0 0 20px rgba(180, 135, 195, 0.4)' }}
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            Calculating...
          </span>
        ) : (
          'Calculate'
        )}
      </button>

      {/* Error */}
      {error && (
        <div className="rounded-xl p-3 text-sm" style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#EF4444' }}>
          {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="rounded-2xl p-5 shadow-lg" style={{ 
          backgroundColor: result.gain >= 0 ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)', 
          borderColor: result.gain >= 0 ? '#22C55E' : '#EF4444', 
          borderWidth: '2px' 
        }}>
          <h3 className="font-black text-xl mb-4 text-center" style={{ color: textPrimary }}>
            {result.gain >= 0 ? '🎉 Profit!' : '📉 Loss'}
          </h3>
          
          <div className="text-center mb-4">
            <p className="text-sm" style={{ color: textSecondary }}>Your {result.shares} shares would be worth</p>
            <p className="text-4xl font-black" style={{ color: textPrimary }}>${result.currentValue.toFixed(2)}</p>
            <p className="text-xl font-bold mt-1" style={{ color: result.gain >= 0 ? '#22C55E' : '#EF4444' }}>
              {result.gain >= 0 ? '▲' : '▼'} ${Math.abs(result.gain).toFixed(2)} ({result.gain >= 0 ? '+' : ''}{result.gainPercent.toFixed(2)}%)
            </p>
          </div>
          
          <div className="space-y-2 text-sm mb-4 pt-4" style={{ borderTopWidth: '1px', borderColor: 'rgba(255,255,255,0.2)' }}>
            <div className="flex justify-between">
              <span style={{ color: textSecondary }}>Buy Price</span>
              <span className="font-bold" style={{ color: textPrimary }}>${result.historicalPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: textSecondary }}>Current Price (Live)</span>
              <span className="font-bold" style={{ color: textPrimary }}>${result.currentPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: textSecondary }}>Total Invested</span>
              <span className="font-bold" style={{ color: textPrimary }}>${result.totalInvested.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: textSecondary }}>Days Held</span>
              <span className="font-bold" style={{ color: textPrimary }}>{result.daysBetween}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: textSecondary }}>Annualized Return</span>
              <span className="font-bold" style={{ color: result.annualizedReturn >= 0 ? '#22C55E' : '#EF4444' }}>
                {result.annualizedReturn >= 0 ? '+' : ''}{result.annualizedReturn.toFixed(2)}%
              </span>
            </div>
          </div>
          
          <button
            onClick={handleAddToPortfolio}
            className="w-full py-3 rounded-full font-bold text-white transition-all"
            style={{ backgroundColor: '#22C55E', boxShadow: '0 0 15px rgba(34, 197, 94, 0.4)' }}
          >
            ✓ Add to My Portfolio
          </button>
        </div>
      )}

      {/* API Info */}
      <div className="rounded-2xl p-4 shadow-lg text-center" style={{ backgroundColor: bgCard }}>
        <p className="text-xs" style={{ color: textSecondary }}>
          📡 Real-time data from <span className="font-bold">Finnhub</span> & <span className="font-bold">Alpha Vantage</span>
        </p>
      </div>
    </div>
  );
};

// Stock Card Component with real-time data
const StockCard = ({ stock, onToggleWatchlist, isWatched, onClick, darkMode }) => {
  const priceChange = stock.change || 0;
  const percentChange = stock.changePercent || 0;
  const isUp = priceChange >= 0;
  const color = isUp ? '#22C55E' : '#EF4444';
  
  const bgCard = darkMode ? '#6B4D8A' : '#E8DFF5';
  const textPrimary = darkMode ? '#FFFFFF' : '#2D1B4E';
  const textSecondary = darkMode ? '#D4B8E0' : '#6B4D8A';
  
  return (
    <div 
      className="rounded-xl p-4 shadow-lg cursor-pointer hover:scale-[1.02] transition-all"
      style={{ backgroundColor: bgCard }}
      onClick={() => onClick(stock)}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-full flex items-center justify-center font-black text-sm text-white shadow-lg"
            style={{ background: 'linear-gradient(135deg, #9163A8, #6B4D8A)' }}
          >
            {stock.symbol.slice(0, 2)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base" style={{ color: textPrimary }}>{stock.symbol}</h3>
              <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: '#22C55E' }}></div>
            </div>
            <p className="text-xs" style={{ color: textSecondary }}>{stock.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-16 h-8">
            <LineChart data={stock.history?.slice(-10) || []} color={color} height={32} />
          </div>
          <div className="text-right min-w-[70px]">
            <p className="font-bold text-base" style={{ color: textPrimary }}>${stock.price?.toFixed(2) || '0.00'}</p>
            <p className="text-xs font-semibold" style={{ color }}>
              {isUp ? '▲' : '▼'} {Math.abs(percentChange).toFixed(2)}%
            </p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(stock.symbol);
            }}
            className="p-2 rounded-full transition-all"
            style={{ 
              color: isWatched ? '#F4E4FA' : '#9163A8',
              filter: isWatched ? 'drop-shadow(0 0 6px rgba(244, 228, 250, 0.6))' : 'none'
            }}
          >
            <svg className="w-5 h-5" fill={isWatched ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

// Trade Modal Component
const TradeModal = ({ stock, onClose, portfolio, setPortfolio, cash, setCash, darkMode }) => {
  const [action, setAction] = useState('buy');
  const [shares, setShares] = useState('');
  
  if (!stock) return null;
  
  const bgModal = darkMode ? '#2D1B4E' : '#FFFFFF';
  const bgCard = darkMode ? '#6B4D8A' : '#E8DFF5';
  const textPrimary = darkMode ? '#FFFFFF' : '#2D1B4E';
  const textSecondary = darkMode ? '#D4B8E0' : '#6B4D8A';
  
  const shareCount = parseFloat(shares) || 0;
  const totalCost = shareCount * stock.price;
  const currentHolding = portfolio.find(p => p.symbol === stock.symbol);
  const maxSellShares = currentHolding?.shares || 0;
  
  const priceChange = stock.change || 0;
  const isUp = priceChange >= 0;
  const color = isUp ? '#22C55E' : '#EF4444';
  
  const handleTrade = () => {
    if (action === 'buy') {
      if (totalCost > cash || shareCount <= 0) return;
      setCash(prev => prev - totalCost);
      setPortfolio(prev => {
        const existing = prev.find(p => p.symbol === stock.symbol);
        if (existing) {
          return prev.map(p => 
            p.symbol === stock.symbol 
              ? { ...p, shares: p.shares + shareCount, avgCost: ((p.avgCost * p.shares) + totalCost) / (p.shares + shareCount) }
              : p
          );
        }
        return [...prev, { symbol: stock.symbol, shares: shareCount, avgCost: stock.price }];
      });
    } else {
      if (shareCount > maxSellShares || shareCount <= 0) return;
      setCash(prev => prev + totalCost);
      setPortfolio(prev => prev.map(p => 
        p.symbol === stock.symbol ? { ...p, shares: p.shares - shareCount } : p
      ).filter(p => p.shares > 0));
    }
    onClose();
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-end justify-center z-50" onClick={onClose}>
      <div 
        className="w-full max-w-md rounded-t-3xl p-6 max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: bgModal }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-2xl font-black" style={{ color: textPrimary }}>{stock.symbol}</h2>
            <p className="font-medium" style={{ color: textSecondary }}>{stock.name}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full" style={{ backgroundColor: bgCard }}>
            <svg className="w-6 h-6" style={{ color: textSecondary }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <p className="text-3xl font-black" style={{ color: textPrimary }}>${stock.price?.toFixed(2)}</p>
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#22C55E' }}></div>
            <span className="text-xs font-bold" style={{ color: textSecondary }}>LIVE</span>
          </div>
          <p className="font-semibold" style={{ color }}>
            {isUp ? '▲' : '▼'} ${Math.abs(priceChange).toFixed(2)} ({stock.changePercent?.toFixed(2) || 0}%)
          </p>
        </div>
        
        <div className="h-24 mb-4">
          <LineChart data={stock.history || []} color={color} height={96} />
        </div>
        
        {currentHolding && (
          <div className="rounded-xl p-4 mb-4" style={{ backgroundColor: bgCard }}>
            <p className="text-sm font-medium" style={{ color: textSecondary }}>Your Position</p>
            <p className="font-bold" style={{ color: textPrimary }}>{currentHolding.shares.toFixed(4)} shares</p>
            <p className="text-sm" style={{ color: textSecondary }}>
              Value: ${(currentHolding.shares * stock.price).toFixed(2)}
            </p>
          </div>
        )}
        
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setAction('buy')}
            className="flex-1 py-3 rounded-full font-semibold transition-all text-white"
            style={{ 
              backgroundColor: action === 'buy' ? '#22C55E' : bgCard,
              color: action === 'buy' ? 'white' : textPrimary
            }}
          >
            Buy
          </button>
          <button
            onClick={() => setAction('sell')}
            className="flex-1 py-3 rounded-full font-semibold transition-all"
            style={{ 
              backgroundColor: action === 'sell' ? '#EF4444' : bgCard,
              color: action === 'sell' ? 'white' : textPrimary
            }}
          >
            Sell
          </button>
        </div>
        
        <div className="mb-4">
          <label className="text-sm mb-1 block" style={{ color: textSecondary }}>Shares</label>
          <input
            type="number"
            step="0.0001"
            min="0"
            value={shares}
            onChange={(e) => setShares(e.target.value)}
            placeholder="0"
            className="w-full p-3 rounded-xl text-2xl font-semibold text-center focus:outline-none"
            style={{ backgroundColor: bgCard, color: textPrimary }}
          />
        </div>
        
        <div className="flex justify-between text-sm mb-4" style={{ color: textSecondary }}>
          <span>Estimated {action === 'buy' ? 'Cost' : 'Credit'}</span>
          <span className="font-semibold" style={{ color: textPrimary }}>${totalCost.toFixed(2)}</span>
        </div>
        
        <div className="flex justify-between text-sm mb-6" style={{ color: textSecondary }}>
          <span>{action === 'buy' ? 'Buying Power' : 'Available'}</span>
          <span className="font-semibold" style={{ color: textPrimary }}>
            {action === 'buy' ? `$${cash.toFixed(2)}` : `${maxSellShares.toFixed(4)} shares`}
          </span>
        </div>
        
        <button
          onClick={handleTrade}
          disabled={shareCount <= 0 || (action === 'buy' && totalCost > cash) || (action === 'sell' && shareCount > maxSellShares)}
          className="w-full py-4 rounded-full font-semibold text-white disabled:opacity-50"
          style={{ backgroundColor: action === 'buy' ? '#22C55E' : '#EF4444' }}
        >
          {action === 'buy' ? 'Buy' : 'Sell'} {stock.symbol}
        </button>
      </div>
    </div>
  );
};

// Main App Component
export default function BobbinHood() {
  const [activeTab, setActiveTab] = useState('home');
  const [stocks, setStocks] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [whatIfPortfolio, setWhatIfPortfolio] = useState([]);
  const [watchlist, setWatchlist] = useState(['AAPL', 'TSLA', 'NVDA']);
  const [cash, setCash] = useState(10000);
  const [cashInput, setCashInput] = useState('10000');
  const [selectedStock, setSelectedStock] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [darkMode, setDarkMode] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);

  // Theme colors
  const bgMain = darkMode ? '#2D1B4E' : '#F5EEFA';
  const bgHeader = darkMode ? '#1E1036' : '#E8DFF5';
  const bgCard = darkMode ? '#6B4D8A' : '#FFFFFF';
  const textPrimary = darkMode ? '#FFFFFF' : '#2D1B4E';
  const textSecondary = darkMode ? '#D4B8E0' : '#6B4D8A';
  const accent = '#B487C3';

  // Fetch real-time quote from Finnhub
  const fetchQuote = async (symbol) => {
    try {
      const response = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${FINNHUB_KEY}`
      );
      const data = await response.json();
      if (data && data.c) {
        return {
          price: data.c,
          change: data.d,
          changePercent: data.dp,
          high: data.h,
          low: data.l,
          open: data.o,
          prevClose: data.pc
        };
      }
    } catch (err) {
      console.error(`Error fetching ${symbol}:`, err);
    }
    return null;
  };

  // Search stocks using Finnhub
  const searchStocks = async (query) => {
    if (!query || query.length < 1) {
      setSearchResults([]);
      return;
    }
    
    setSearchLoading(true);
    try {
      const response = await fetch(
        `https://finnhub.io/api/v1/search?q=${query}&token=${FINNHUB_KEY}`
      );
      const data = await response.json();
      if (data && data.result) {
        // Filter for US stocks only
        const usStocks = data.result
          .filter(r => r.type === 'Common Stock' && !r.symbol.includes('.'))
          .slice(0, 10);
        setSearchResults(usStocks);
      }
    } catch (err) {
      console.error('Search error:', err);
    }
    setSearchLoading(false);
  };

  // Initialize with real-time data
  const initializeStocks = useCallback(async () => {
    const initialStocks = await Promise.all(
      STOCK_SYMBOLS.map(async (symbol) => {
        const quote = await fetchQuote(symbol);
        const basePrice = quote?.price || 100;
        return {
          symbol,
          name: COMPANY_NAMES[symbol] || symbol,
          price: quote?.price || basePrice,
          change: quote?.change || 0,
          changePercent: quote?.changePercent || 0,
          high: quote?.high || basePrice,
          low: quote?.low || basePrice,
          history: generateHistoricalData(basePrice)
        };
      })
    );
    setStocks(initialStocks);
    setLastUpdate(new Date());
  }, []);

  // Update prices periodically
  const updatePrices = useCallback(async () => {
    const updatedStocks = await Promise.all(
      stocks.map(async (stock) => {
        const quote = await fetchQuote(stock.symbol);
        if (quote) {
          return {
            ...stock,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
            high: quote.high,
            low: quote.low,
            history: [...stock.history.slice(-29), { date: new Date().toLocaleDateString(), price: quote.price }]
          };
        }
        return stock;
      })
    );
    setStocks(updatedStocks);
    setLastUpdate(new Date());
  }, [stocks]);

  // Initialize
  useEffect(() => {
    initializeStocks();
  }, []);

  // Update prices every 15 seconds
  useEffect(() => {
    if (stocks.length === 0) return;
    const interval = setInterval(updatePrices, 15000);
    return () => clearInterval(interval);
  }, [stocks.length > 0]);

  // Update time
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Debounced search
  useEffect(() => {
    const timeout = setTimeout(() => {
      searchStocks(searchQuery);
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const toggleWatchlist = (symbol) => {
    setWatchlist(prev => 
      prev.includes(symbol) ? prev.filter(s => s !== symbol) : [...prev, symbol]
    );
  };

  // Calculate portfolio values
  const portfolioValue = portfolio.reduce((total, holding) => {
    const stock = stocks.find(s => s.symbol === holding.symbol);
    return total + (stock ? stock.price * holding.shares : 0);
  }, 0);

  const whatIfValue = whatIfPortfolio.reduce((total, holding) => {
    const stock = stocks.find(s => s.symbol === holding.symbol);
    return total + (stock ? stock.price * holding.shares : holding.currentPrice * holding.shares);
  }, 0);

  const totalPortfolioValue = cash + portfolioValue + whatIfValue;

  const filteredStocks = stocks.filter(stock => 
    stock.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
    stock.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const watchlistStocks = stocks.filter(stock => watchlist.includes(stock.symbol));

  // Handle cash input properly
  const handleCashChange = (value) => {
    setCashInput(value);
    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue >= 0) {
      setCash(numValue);
    }
  };

  const handleCashBlur = () => {
    setCashInput(cash.toFixed(2));
  };

  const handleCashFocus = () => {
    setCashInput('');
  };

  // Render content
  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div className="pb-24">
            {/* Header */}
            <div className="p-4 pt-6">
              <div className="flex justify-between items-center mb-1">
                <p className="text-sm font-medium uppercase tracking-wider" style={{ color: accent }}>Portfolio</p>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#22C55E' }}></div>
                  <p className="text-xs font-medium" style={{ color: textSecondary }}>
                    {currentTime.toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <h1 className="text-4xl font-black" style={{ color: textPrimary }}>${totalPortfolioValue.toFixed(2)}</h1>
              <p className="text-sm" style={{ color: textSecondary }}>
                Cash: ${cash.toFixed(2)} • Updated: {lastUpdate?.toLocaleTimeString() || 'Loading...'}
              </p>
            </div>

            {/* What If Portfolio */}
            {whatIfPortfolio.length > 0 && (
              <div className="px-4 mb-6">
                <h2 className="text-lg font-black mb-3 flex items-center gap-2" style={{ color: textPrimary }}>
                  📊 MY POSITIONS
                  <span className="text-xs px-2 py-1 rounded-full font-bold" style={{ backgroundColor: '#22C55E', color: 'white' }}>
                    What If
                  </span>
                </h2>
                {whatIfPortfolio.map((position, index) => {
                  const stock = stocks.find(s => s.symbol === position.symbol);
                  const currentPrice = stock?.price || position.currentPrice;
                  const totalValue = currentPrice * position.shares;
                  const totalCost = position.avgCost * position.shares;
                  const gain = totalValue - totalCost;
                  const gainPercent = (gain / totalCost) * 100;
                  const isGain = gain >= 0;
                  
                  return (
                    <SwipeableCard 
                      key={index} 
                      onDelete={() => setWhatIfPortfolio(prev => prev.filter((_, i) => i !== index))}
                      deleteLabel="Remove"
                    >
                      <div 
                        className="rounded-xl p-4 shadow-lg"
                        style={{ backgroundColor: bgCard, borderColor: isGain ? '#22C55E' : '#EF4444', borderWidth: '2px' }}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-bold text-lg" style={{ color: textPrimary }}>{position.symbol}</h3>
                            <p className="text-xs" style={{ color: textSecondary }}>{position.shares.toFixed(4)} shares @ ${position.avgCost.toFixed(2)}</p>
                            <p className="text-xs" style={{ color: textSecondary }}>Bought: {position.dateBought}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-lg" style={{ color: textPrimary }}>${totalValue.toFixed(2)}</p>
                            <p className="text-sm font-bold" style={{ color: isGain ? '#22C55E' : '#EF4444' }}>
                              {isGain ? '▲' : '▼'} ${Math.abs(gain).toFixed(2)} ({isGain ? '+' : ''}{gainPercent.toFixed(2)}%)
                            </p>
                          </div>
                        </div>
                        <p className="text-xs mt-2 text-right" style={{ color: textSecondary }}>← Swipe to remove</p>
                      </div>
                    </SwipeableCard>
                  );
                })}
              </div>
            )}

            {/* Trading Portfolio */}
            {portfolio.length > 0 && (
              <div className="px-4 mb-6">
                <h2 className="text-lg font-black mb-3" style={{ color: textPrimary }}>TRADING POSITIONS</h2>
                {portfolio.map((holding, index) => {
                  const stock = stocks.find(s => s.symbol === holding.symbol);
                  if (!stock) return null;
                  const value = stock.price * holding.shares;
                  const gain = value - (holding.avgCost * holding.shares);
                  const isGain = gain >= 0;
                  
                  return (
                    <SwipeableCard
                      key={holding.symbol}
                      onDelete={() => {
                        setCash(prev => prev + value);
                        setPortfolio(prev => prev.filter(p => p.symbol !== holding.symbol));
                      }}
                      deleteLabel="Sell All"
                    >
                      <div 
                        className="rounded-xl p-4 shadow-lg cursor-pointer"
                        style={{ backgroundColor: bgCard }}
                        onClick={() => setSelectedStock(stock)}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <h3 className="font-bold" style={{ color: textPrimary }}>{holding.symbol}</h3>
                            <p className="text-xs" style={{ color: textSecondary }}>{holding.shares.toFixed(4)} shares</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold" style={{ color: textPrimary }}>${value.toFixed(2)}</p>
                            <p className="text-xs font-semibold" style={{ color: isGain ? '#22C55E' : '#EF4444' }}>
                              {isGain ? '▲' : '▼'} ${Math.abs(gain).toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <p className="text-xs mt-2 text-right" style={{ color: textSecondary }}>← Swipe to sell all</p>
                      </div>
                    </SwipeableCard>
                  );
                })}
              </div>
            )}

            {/* Watchlist */}
            <div className="px-4 mb-6">
              <h2 className="text-lg font-black mb-3" style={{ color: textPrimary }}>WATCHLIST</h2>
              {watchlistStocks.length === 0 ? (
                <p className="text-sm" style={{ color: textSecondary }}>Add stocks to your watchlist</p>
              ) : (
                watchlistStocks.map(stock => (
                  <div className="mb-3" key={stock.symbol}>
                    <StockCard
                      stock={stock}
                      onToggleWatchlist={toggleWatchlist}
                      isWatched={true}
                      onClick={setSelectedStock}
                      darkMode={darkMode}
                    />
                  </div>
                ))
              )}
            </div>

            {/* All Stocks */}
            <div className="px-4">
              <h2 className="text-lg font-black mb-3" style={{ color: textPrimary }}>MARKET</h2>
              {stocks.slice(0, 10).map(stock => (
                <div className="mb-3" key={stock.symbol}>
                  <StockCard
                    stock={stock}
                    onToggleWatchlist={toggleWatchlist}
                    isWatched={watchlist.includes(stock.symbol)}
                    onClick={setSelectedStock}
                    darkMode={darkMode}
                  />
                </div>
              ))}
            </div>
          </div>
        );

      case 'search':
        return (
          <div className="pb-24 pt-6 px-4">
            <h1 className="text-2xl font-black mb-4" style={{ color: textPrimary }}>Search Stocks</h1>
            <div className="relative mb-6">
              <input
                type="text"
                placeholder="Search any stock symbol..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full p-4 pl-12 rounded-xl font-medium focus:outline-none"
                style={{ backgroundColor: bgCard, color: textPrimary }}
              />
              <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2" style={{ color: accent }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              {searchLoading && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  <div className="w-5 h-5 border-2 border-purple-400 border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
            
            {/* API Search Results */}
            {searchResults.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-bold mb-2" style={{ color: textSecondary }}>SEARCH RESULTS</h3>
                {searchResults.map(result => (
                  <div
                    key={result.symbol}
                    className="p-4 rounded-xl mb-2 cursor-pointer"
                    style={{ backgroundColor: bgCard }}
                    onClick={async () => {
                      const quote = await fetchQuote(result.symbol);
                      if (quote) {
                        setSelectedStock({
                          symbol: result.symbol,
                          name: result.description,
                          price: quote.price,
                          change: quote.change,
                          changePercent: quote.changePercent,
                          history: generateHistoricalData(quote.price)
                        });
                      }
                    }}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="font-bold" style={{ color: textPrimary }}>{result.symbol}</h4>
                        <p className="text-xs" style={{ color: textSecondary }}>{result.description}</p>
                      </div>
                      <svg className="w-5 h-5" style={{ color: textSecondary }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Tracked Stocks */}
            <h3 className="text-sm font-bold mb-2" style={{ color: textSecondary }}>TRACKED STOCKS</h3>
            {filteredStocks.map(stock => (
              <div className="mb-3" key={stock.symbol}>
                <StockCard
                  stock={stock}
                  onToggleWatchlist={toggleWatchlist}
                  isWatched={watchlist.includes(stock.symbol)}
                  onClick={setSelectedStock}
                  darkMode={darkMode}
                />
              </div>
            ))}
          </div>
        );

      case 'whatif':
        return (
          <div className="pb-24 pt-6 px-4">
            <WhatIfCalculator 
              onAddToPortfolio={(position) => setWhatIfPortfolio(prev => [...prev, position])}
              darkMode={darkMode}
            />
          </div>
        );

      case 'account':
        return (
          <div className="pb-24 pt-6 px-4">
            <div className="flex items-center gap-4 mb-6">
              <div 
                className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-black"
                style={{ background: 'linear-gradient(135deg, #B487C3, #6B4D8A)' }}
              >
                B
              </div>
              <div>
                <h1 className="text-2xl font-black" style={{ color: textPrimary }}>Bobbin Hood</h1>
                <p style={{ color: textSecondary }}>@bobbinhood</p>
              </div>
            </div>
            
            {/* Account Summary */}
            <div className="rounded-2xl p-4 shadow-lg mb-4" style={{ backgroundColor: bgCard }}>
              <h3 className="font-bold mb-3" style={{ color: textPrimary }}>Account Summary</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span style={{ color: textSecondary }}>Total Value</span>
                  <span className="font-bold" style={{ color: textPrimary }}>${totalPortfolioValue.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: textSecondary }}>Cash</span>
                  <span className="font-bold" style={{ color: textPrimary }}>${cash.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: textSecondary }}>Positions Value</span>
                  <span className="font-bold" style={{ color: textPrimary }}>${(portfolioValue + whatIfValue).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Theme Toggle */}
            <div className="rounded-2xl p-4 shadow-lg mb-4" style={{ backgroundColor: bgCard }}>
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-bold" style={{ color: textPrimary }}>Theme</h3>
                  <p className="text-sm" style={{ color: textSecondary }}>{darkMode ? 'Dark Mode' : 'Light Mode'}</p>
                </div>
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="w-14 h-8 rounded-full relative transition-all"
                  style={{ backgroundColor: darkMode ? '#B487C3' : '#D4B8E0' }}
                >
                  <div 
                    className="w-6 h-6 rounded-full absolute top-1 transition-all shadow-md flex items-center justify-center"
                    style={{ 
                      backgroundColor: 'white',
                      left: darkMode ? '28px' : '4px'
                    }}
                  >
                    {darkMode ? '🌙' : '☀️'}
                  </div>
                </button>
              </div>
            </div>

            {/* Cash Settings */}
            <div className="rounded-2xl p-4 shadow-lg mb-4" style={{ backgroundColor: bgCard }}>
              <h3 className="font-bold mb-3" style={{ color: textPrimary }}>Set Cash Balance</h3>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-xl" style={{ color: textPrimary }}>$</span>
                <input
                  type="number"
                  value={cashInput}
                  onChange={(e) => handleCashChange(e.target.value)}
                  onFocus={handleCashFocus}
                  onBlur={handleCashBlur}
                  placeholder="Enter amount..."
                  className="w-full p-4 pl-10 rounded-xl font-bold text-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
                  style={{ backgroundColor: darkMode ? '#9163A8' : '#F5EEFA', color: textPrimary }}
                />
              </div>
              <div className="flex gap-2 mt-3">
                {[1000, 5000, 10000, 25000, 50000].map(amount => (
                  <button
                    key={amount}
                    onClick={() => {
                      setCash(amount);
                      setCashInput(amount.toString());
                    }}
                    className="flex-1 py-2 rounded-lg text-xs font-bold transition-all"
                    style={{ 
                      backgroundColor: cash === amount ? '#B487C3' : (darkMode ? '#9163A8' : '#E8DFF5'),
                      color: cash === amount ? 'white' : textPrimary
                    }}
                  >
                    ${amount >= 1000 ? `${amount/1000}k` : amount}
                  </button>
                ))}
              </div>
            </div>

            {/* API Status */}
            <div className="rounded-2xl p-4 shadow-lg" style={{ backgroundColor: bgCard }}>
              <h3 className="font-bold mb-3" style={{ color: textPrimary }}>API Status</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#22C55E' }}></div>
                  <span className="text-sm" style={{ color: textSecondary }}>Finnhub (Real-time)</span>
                  <span className="text-xs font-bold" style={{ color: '#22C55E' }}>Connected</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#22C55E' }}></div>
                  <span className="text-sm" style={{ color: textSecondary }}>Alpha Vantage (Historical)</span>
                  <span className="text-xs font-bold" style={{ color: '#22C55E' }}>Connected</span>
                </div>
                <p className="text-xs mt-2" style={{ color: textSecondary }}>
                  Last update: {lastUpdate?.toLocaleTimeString() || 'Never'}
                </p>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen max-w-md mx-auto relative transition-colors duration-300" style={{ backgroundColor: bgMain }}>
      {/* Header */}
      <div 
        className="px-4 pt-12 pb-3 flex justify-between items-center border-b sticky top-0 z-40 transition-colors duration-300" 
        style={{ backgroundColor: bgHeader, borderColor: darkMode ? '#6B4D8A' : '#D4B8E0' }}
      >
        <h1 className="text-2xl font-black tracking-tight">
          <span 
            className="px-3 py-1 rounded-lg"
            style={{ 
              color: darkMode ? '#F4E4FA' : '#2D1B4E',
              textShadow: darkMode ? '0 0 20px #B487C3, 0 0 40px #B487C3' : 'none',
              border: `2px solid ${darkMode ? '#1E1036' : '#B487C3'}`,
              backgroundColor: darkMode ? 'rgba(30, 16, 54, 0.5)' : 'rgba(180, 135, 195, 0.2)'
            }}
          >
            Bobbin'Hood
          </span>
        </h1>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="text-xl"
          >
            {darkMode ? '🌙' : '☀️'}
          </button>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#22C55E' }}></div>
            <span className="text-xs font-medium" style={{ color: textSecondary }}>Live</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="overflow-y-auto" style={{ height: 'calc(100vh - 140px)' }}>
        {renderContent()}
      </div>

      {/* Trade Modal */}
      <TradeModal
        stock={selectedStock}
        onClose={() => setSelectedStock(null)}
        portfolio={portfolio}
        setPortfolio={setPortfolio}
        cash={cash}
        setCash={setCash}
        darkMode={darkMode}
      />

      {/* Bottom Navigation */}
      <div 
        className="fixed bottom-0 left-0 right-0 max-w-md mx-auto border-t pb-6 transition-colors duration-300" 
        style={{ backgroundColor: bgHeader, borderColor: darkMode ? '#6B4D8A' : '#D4B8E0' }}
      >
        <div className="flex justify-around py-2">
          {[
            { id: 'home', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', label: 'Home' },
            { id: 'search', icon: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z', label: 'Search' },
            { id: 'whatif', icon: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', label: 'What If' },
            { id: 'account', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z', label: 'Account' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex flex-col items-center p-2 transition-all"
              style={{ color: activeTab === tab.id ? (darkMode ? '#F4E4FA' : '#6B4D8A') : (darkMode ? '#9163A8' : '#B487C3') }}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={activeTab === tab.id ? 2.5 : 2}>
                <path strokeLinecap="round" strokeLinejoin="round" d={tab.icon} />
              </svg>
              <span className="text-xs mt-1 font-medium">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
