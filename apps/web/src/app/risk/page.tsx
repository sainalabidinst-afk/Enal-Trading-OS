"use client";

import { useEffect, useState } from "react";
import { Card } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function RiskPage() {
  const [limits, setLimits] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([sdk.risk.getLimits(), sdk.risk.getAlerts()]).then(([limitsRes, alertsRes]) => {
      if (limitsRes.success) setLimits(limitsRes.data);
      if (alertsRes.success) setAlerts(alertsRes.data);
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
              <a href="/risk" className="text-gray-900 font-medium">Risk</a>
              <a href="/automation" className="text-gray-700 hover:text-gray-900">Automation</a>
              <a href="/ai" className="text-gray-700 hover:text-gray-900">AI</a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold mb-6">Risk</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Risk Limits">
            {limits.length === 0 ? (
              <p className="text-gray-500">No risk limits configured</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2">Type</th>
                      <th className="text-right py-2">Value</th>
                      <th className="text-right py-2">Current</th>
                      <th className="text-right py-2">Max Allowed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {limits.map((limit: any) => (
                      <tr key={limit.id} className="border-b">
                        <td className="py-2">{limit.type}</td>
                        <td className="text-right py-2">{limit.value.toLocaleString()}</td>
                        <td className="text-right py-2">{limit.current.toLocaleString()}</td>
                        <td className="text-right py-2">{limit.maxAllowed.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Risk Alerts">
            {alerts.length === 0 ? (
              <p className="text-gray-500">No active alerts</p>
            ) : (
              <div className="space-y-2">
                {alerts.map((alert: any) => (
                  <div key={alert.id} className="p-3 bg-red-50 border border-red-200 rounded">
                    <div className="font-medium text-red-800">{alert.type}</div>
                    <div className="text-sm text-red-600">{alert.message}</div>
                    <div className="text-xs text-red-400 mt-1">{new Date(alert.timestamp).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
