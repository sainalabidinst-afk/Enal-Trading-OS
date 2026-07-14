"use client";

import { useState } from "react";
import { Card } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function TradingPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [form, setForm] = useState({ symbol: "", side: "buy", type: "market", quantity: 100, price: "" });
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    const response = await sdk.trading.getOrders();
    if (response.success) setOrders(response.data);
    setLoading(false);
  };

  useState(() => {
    loadOrders();
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const response = await sdk.trading.placeOrder({
      symbol: form.symbol,
      side: form.side,
      type: form.type,
      quantity: form.quantity,
      ...(form.price && { price: parseFloat(form.price) }),
    });
    if (response.success) {
      setForm({ symbol: "", side: "buy", type: "market", quantity: 100, price: "" });
      loadOrders();
    }
  };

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
              <a href="/trading" className="text-gray-900 font-medium">Trading</a>
              <a href="/risk" className="text-gray-700 hover:text-gray-900">Risk</a>
              <a href="/automation" className="text-gray-700 hover:text-gray-900">Automation</a>
              <a href="/ai" className="text-gray-700 hover:text-gray-900">AI</a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold mb-6">Trading</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Place Order">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Symbol</label>
                <input type="text" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} className="w-full border rounded px-3 py-2" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Side</label>
                  <select value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })} className="w-full border rounded px-3 py-2">
                    <option value="buy">Buy</option>
                    <option value="sell">Sell</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Type</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full border rounded px-3 py-2">
                    <option value="market">Market</option>
                    <option value="limit">Limit</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Quantity</label>
                  <input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: parseInt(e.target.value) || 0 })} className="w-full border rounded px-3 py-2" required />
                </div>
                {form.type === "limit" && (
                  <div>
                    <label className="block text-sm font-medium mb-1">Price</label>
                    <input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full border rounded px-3 py-2" required />
                  </div>
                )}
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700">Place Order</button>
            </form>
          </Card>

          <Card title="Recent Orders">
            {orders.length === 0 ? (
              <p className="text-gray-500">No orders yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2">Order ID</th>
                      <th className="text-left py-2">Symbol</th>
                      <th className="text-left py-2">Side</th>
                      <th className="text-right py-2">Quantity</th>
                      <th className="text-left py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 20).map((order) => (
                      <tr key={order.id} className="border-b">
                        <td className="py-2">{order.id}</td>
                        <td className="py-2">{order.symbol}</td>
                        <td className="py-2">{order.side}</td>
                        <td className="text-right py-2">{order.quantity}</td>
                        <td className="py-2">{order.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
