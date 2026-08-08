export type Holding = {
  symbol: string;
  name: string;
  quantity: number;
  price: number;
  dayChange: number;
  marketValue: number;
  allocation: number;
};

export type ActivityItem = {
  id: string;
  type: 'Buy' | 'Sell' | 'Dividend' | 'Deposit';
  description: string;
  amount: number;
  timestamp: string;
  status: 'Completed' | 'Pending';
};

export const portfolioSummary = {
  value: 248932.18,
  cash: 18340.55,
  dayChange: 1843.25,
  dayChangePercent: 0.75,
  totalGain: 38642.11,
  riskProfile: 'Moderate growth'
};

export const portfolioSeries = [
  { x: 'Jan', y: 221000 },
  { x: 'Feb', y: 226400 },
  { x: 'Mar', y: 219800 },
  { x: 'Apr', y: 235100 },
  { x: 'May', y: 239700 },
  { x: 'Jun', y: 248932 }
];

export const holdings: Holding[] = [
  {
    symbol: 'VTI',
    name: 'Vanguard Total Stock Market ETF',
    quantity: 260,
    price: 286.42,
    dayChange: 0.68,
    marketValue: 74469.2,
    allocation: 29.9
  },
  {
    symbol: 'VXUS',
    name: 'Vanguard Total International Stock ETF',
    quantity: 330,
    price: 70.12,
    dayChange: -0.21,
    marketValue: 23139.6,
    allocation: 9.3
  },
  {
    symbol: 'BND',
    name: 'Vanguard Total Bond Market ETF',
    quantity: 410,
    price: 73.84,
    dayChange: 0.12,
    marketValue: 30274.4,
    allocation: 12.2
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    quantity: 95,
    price: 512.66,
    dayChange: 1.14,
    marketValue: 48702.7,
    allocation: 19.6
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    quantity: 140,
    price: 229.35,
    dayChange: -0.48,
    marketValue: 32109,
    allocation: 12.9
  }
];

export const activity: ActivityItem[] = [
  {
    id: 'act-1',
    type: 'Buy',
    description: 'Bought 5 shares of VTI',
    amount: -1432.1,
    timestamp: '2026-08-06T17:32:00-07:00',
    status: 'Completed'
  },
  {
    id: 'act-2',
    type: 'Dividend',
    description: 'Quarterly dividend from BND',
    amount: 128.44,
    timestamp: '2026-08-05T09:15:00-07:00',
    status: 'Completed'
  },
  {
    id: 'act-3',
    type: 'Deposit',
    description: 'Scheduled cash deposit',
    amount: 1000,
    timestamp: '2026-08-04T07:00:00-07:00',
    status: 'Completed'
  },
  {
    id: 'act-4',
    type: 'Sell',
    description: 'Limit sell order for AAPL',
    amount: 2293.5,
    timestamp: '2026-08-07T11:20:00-07:00',
    status: 'Pending'
  }
];

export const allocationData = holdings.map((holding) => ({
  x: holding.symbol,
  y: holding.allocation
}));

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2
  }).format(value);

export const formatPercent = (value: number) =>
  `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
