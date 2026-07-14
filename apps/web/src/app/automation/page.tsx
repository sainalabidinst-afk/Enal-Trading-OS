"use client";

import { useEffect, useState } from "react";
import { Card, Badge } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function AutomationPage() {
  const [strategies, setStrategies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    sdk.automation.getStrategies().then((response) => {
      if (response.success) setStrategies(response.data);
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
              <a href="/portfolio" className="text-gray-700 hover:text-gray-900">Portfolio</a>
              <a href="/trading" className="text-gray-700 hover:text-gray-900">Trading</a>
              <a href="/risk" className="text-gray-700 hover:text-gray-900">Risk</a>
              <a href="/automation" className="text-gray-900 font-medium">Automation</a>
              <a href="/ai" className="text-gray-700 hover:text-gray-900">AI</a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold mb-6">Automation</h2>

        <Card title="Strategies">
          {strategies.length === 0 ? (
            <p className="text-gray-500">No strategies configured</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {strategies.map((strategy: any) => (
                <div key={strategy.id} className="border rounded p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-medium">{strategy.name}</h3>
                    <Badge color={strategy.status === "active" ? "green" : strategy.status === "stopped" ? "red" : "gray"}>{strategy.status}</Badge>
                  </div>
                  <div className="text-sm text-gray-500 mb-4">
                    {strategy.symbols?.join(", ") || "No symbols"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
