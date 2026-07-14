"use client";

import { useEffect, useState } from "react";
import { KPICard, Card } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    sdk.dashboard.getSummary().then((response) => {
      if (response.success) setSummary(response.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="p-8">Loading...</div>;
  if (!summary) return <div className="p-8">Failed to load dashboard</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold">Enal Trading OS</h1>
            </div>
            <div className="flex items-center space-x-4">
              <a href="/dashboard" className="text-gray-900 font-medium">Dashboard</a>
              <a href="/market" className="text-gray-700 hover:text-gray-900">Market</a>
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
        <h2 className="text-2xl font-bold mb-6">Dashboard</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard label="Portfolio Value" value={`$${summary.totalValue.toLocaleString()}`} />
          <KPICard label="Total P&L" value={`$${summary.totalPnL.toLocaleString()}`} change={summary.totalPnLPercent} changeLabel="%" />
          <KPICard label="Open Positions" value={summary.positions} />
          <KPICard label="Cash" value={`$${summary.cash.toLocaleString()}`} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Portfolio Summary">
            <div className="space-y-2">
              <div className="flex justify-between"><span>Total Value:</span><span className="font-medium">${summary.totalValue.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Total P&L:</span><span className="font-medium">${summary.totalPnL.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Day P&L:</span><span className="font-medium">${summary.dayPnL.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Exposure:</span><span className="font-medium">{(summary.exposure * 100).toFixed(1)}%</span></div>
            </div>
          </Card>

          <Card title="Quick Actions">
            <div className="space-y-2">
              <a href="/trading" className="block w-full text-center py-2 px-4 bg-blue-600 text-white rounded hover:bg-blue-700">Place Order</a>
              <a href="/ai" className="block w-full text-center py-2 px-4 bg-purple-600 text-white rounded hover:bg-purple-700">AI Analysis</a>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
