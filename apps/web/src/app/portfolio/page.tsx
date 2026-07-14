"use client";

import { useEffect, useState } from "react";
import { Card, KPICard } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function PortfolioPage() {
  const [summary, setSummary] = useState<any>(null);
  const [positions, setPositions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([sdk.portfolio.getSummary(), sdk.portfolio.getPositions()]).then(([summaryRes, positionsRes]) => {
      if (summaryRes.success) setSummary(summaryRes.data);
      if (positionsRes.success) setPositions(positionsRes.data);
      setLoading(false);
    });
  }, []);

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
              <a href="/market" className="text-gray-700 hover:text-gray-900">Market</a>
              <a href="/portfolio" className="text-gray-900 font-medium">Portfolio</a>
              <a href="/trading" className="text-gray-700 hover:text-gray-900">Trading</a>
              <a href="/risk" className="text-gray-700 hover:text-gray-900">Risk</a>
              <a href="/automation" className="text-gray-700 hover:text-gray-900">Automation</a>
              <a href="/ai" className="text-gray-700 hover:text-gray-900">AI</a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold mb-6">Portfolio</h2>

        {summary && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <KPICard label="Total Value" value={`$${summary.totalValue.toLocaleString()}`} />
            <KPICard label="Total P&L" value={`$${summary.totalPnL.toLocaleString()}`} change={summary.totalPnLPercent} changeLabel="%" />
            <KPICard label="Positions" value={summary.positions} />
            <KPICard label="Exposure" value={`${(summary.exposure * 100).toFixed(1)}%`} />
          </div>
        )}

        <Card title="Positions">
          {positions.length === 0 ? (
            <p className="text-gray-500">No open positions</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2">Symbol</th>
                    <th className="text-left py-2">Side</th>
                    <th className="text-right py-2">Quantity</th>
                    <th className="text-right py-2">Avg Price</th>
                    <th className="text-left py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((position) => (
                    <tr key={position.id} className="border-b">
                      <td className="py-2">{position.symbolId}</td>
                      <td className="py-2">{position.side}</td>
                      <td className="text-right py-2">{position.quantity}</td>
                      <td className="text-right py-2">${position.avgPrice.toFixed(2)}</td>
                      <td className="py-2">{position.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
