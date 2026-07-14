"use client";

import { useEffect, useState } from "react";
import { Card, KPICard } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function MarketPage() {
  const [symbols, setSymbols] = useState<any[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [ohlc, setOHLC] = useState<any>(null);
  const [orderbook, setOrderbook] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    sdk.market.getSymbols().then((response) => {
      if (response.success) setSymbols(response.data);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!selectedSymbol) return;
    sdk.market.getOHLC(selectedSymbol, "1h", 100).then((response) => {
      if (response.success) setOHLC(response.data);
    });
    sdk.market.getOrderBook(selectedSymbol, 10).then((response) => {
      if (response.success) setOrderbook(response.data);
    });
  }, [selectedSymbol]);

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold">Enal Trading OS</h1>
            </div>
            <div className="flex items-center space-x-4">
              <a href="/dashboard" className="text-gray-700 hover:text-gray-900">Dashboard</a>
              <a href="/market" className="text-gray-900 font-medium">Market</a>
              <a href="/portfolio" className="text-gray-700 hover:text-gray-900">Portfolio</a>
              <a href="/trading" className="text-gray-700 hover:text-gray-900">Trading</a>
              <a href="/risk" className="text-gray-700 hover:text-gray-900">Risk</a>
              <a href="/automation" className="text-gray-700 hover:text-gray-900">Automation</a>
              <a href="/ai" className="text-gray-700 hover:text-gray-900">AI</a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold mb-6">Market</h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card title="Symbols">
              <div className="space-y-2">
                {symbols.map((symbol) => (
                  <button key={symbol.id} onClick={() => setSelectedSymbol(symbol.id)} className={`block w-full text-left px-3 py-2 rounded ${selectedSymbol === symbol.id ? "bg-blue-100" : "hover:bg-gray-100"}`}>
                    <div className="font-medium">{symbol.ticker}</div>
                    <div className="text-sm text-gray-500">{symbol.name}</div>
                  </button>
                ))}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {selectedSymbol && (
              <>
                <Card title={`OHLC - ${selectedSymbol}`}>
                  {ohlc && (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2">Time</th>
                            <th className="text-right py-2">Open</th>
                            <th className="text-right py-2">High</th>
                            <th className="text-right py-2">Low</th>
                            <th className="text-right py-2">Close</th>
                            <th className="text-right py-2">Volume</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ohlc.candles.slice(0, 20).map((candle: any, idx: number) => (
                            <tr key={idx} className="border-b">
                              <td className="py-2">{new Date(candle.timestamp).toLocaleString()}</td>
                              <td className="text-right py-2">{candle.open.toFixed(2)}</td>
                              <td className="text-right py-2">{candle.high.toFixed(2)}</td>
                              <td className="text-right py-2">{candle.low.toFixed(2)}</td>
                              <td className="text-right py-2">{candle.close.toFixed(2)}</td>
                              <td className="text-right py-2">{candle.volume.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                <Card title={`Order Book - ${selectedSymbol}`}>
                  {orderbook && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium mb-2 text-green-600">Bids</h4>
                        <div className="space-y-1">
                          {orderbook.bids.slice(0, 10).map((bid: any, idx: number) => (
                            <div key={idx} className="flex justify-between text-sm">
                              <span>{bid.price.toFixed(2)}</span>
                              <span>{bid.quantity}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2 text-red-600">Asks</h4>
                        <div className="space-y-1">
                          {orderbook.asks.slice(0, 10).map((ask: any, idx: number) => (
                            <div key={idx} className="flex justify-between text-sm">
                              <span>{ask.price.toFixed(2)}</span>
                              <span>{ask.quantity}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </Card>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
