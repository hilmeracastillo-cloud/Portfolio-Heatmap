export interface Stock {
  ticker: string;
  name: string;
  quantity: number;
  price: number;
  prevPrice: number;
  sector: string;
  changePercent?: number;
}

export interface SectorData {
  sector: string;
  totalValue: number;
  stocks: Stock[];
}
