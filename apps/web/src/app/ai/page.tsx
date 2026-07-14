"use client";

import { useState } from "react";
import { Card, Badge } from "@enaltrading/ui";
import { EnaltradingSDK } from "@enaltrading/sdk";

const sdk = new EnaltradingSDK(process.env.NEXT_PUBLIC_BFF_URL || "http://localhost:3000");

export default function AIPage() {
  const [symbol, setSymbol] = useState("");
  const [analysis, setAnalysis] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [explanation, setExplanation] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const response = await sdk.ai.analyze(symbol);
    if (response.success) setAnalysis(response.data);
    setLoading(false);
  };

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const response = await sdk.ai.plan("portfolio-1", "optimize");
    if (response.success) {
      setPlan(response.data);
      if (response.data.traceId) {
        const explainRes = await sdk.ai.explain(response.data.traceId);
        if (explainRes.success) setExplanation(explainRes.data);
      }
    }
    setLoading(false);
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
              <a href="/trading" className="text-gray-700 hover:text-gray-900">Trading</a>
              <a href="/risk" className="text-gray-700 hover:text-gray-900">Risk</a>
              <a href="/automation" className="text-gray-700 hover:text-gray-900">Automation</a>
              <a href="/ai" className="text-gray-900 font-medium">AI</a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-2xl font-bold mb-6">AI Insights</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <Card title="Market Analysis">
            <form onSubmit={handleAnalyze} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Symbol</label>
                <input type="text" value={symbol} onChange={(e) => setSymbol(e.target.value)} className="w-full border rounded px-3 py-2" placeholder="AAPL" required />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-purple-600 text-white py-2 rounded hover:bg-purple-700 disabled:opacity-50">
                {loading ? "Analyzing..." : "Analyze"}
              </button>
            </form>
            {analysis && (
              <div className="mt-4 space-y-2">
                <div className="font-medium">Summary: {analysis.summary}</div>
                <div className="text-sm text-gray-600">Signals: {analysis.signals?.length || 0}</div>
                {analysis.signals?.map((signal: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span>{signal.type}</span>
                    <span>{(signal.strength * 100).toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="AI Plan">
            <form onSubmit={handlePlan} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Objective</label>
                <input type="text" defaultValue="optimize" className="w-full border rounded px-3 py-2" required />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-purple-600 text-white py-2 rounded hover:bg-purple-700 disabled:opacity-50">
                {loading ? "Generating..." : "Generate Plan"}
              </button>
            </form>
            {plan && (
              <div className="mt-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Status:</span>
                  <Badge color={plan.riskAssessment?.approved ? "green" : "yellow"}>{plan.riskAssessment?.approved ? "Approved" : "Review Required"}</Badge>
                </div>
                {plan.actions?.map((action: any, idx: number) => (
                  <div key={idx} className="text-sm">
                    <span className="font-medium">{action.type}</span>
                    {action.symbolId && <span className="text-gray-600"> - {action.symbolId}</span>}
                    <div className="text-gray-500">{action.rationale}</div>
                  </div>
                ))}
                {explanation && (
                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="font-medium mb-2">Explanation</div>
                    <div className="text-sm text-gray-600 mb-2">{explanation.reasoning?.join(" ")}</div>
                    <div className="text-xs text-gray-500">Sources: {explanation.dataSources?.join(", ")}</div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
