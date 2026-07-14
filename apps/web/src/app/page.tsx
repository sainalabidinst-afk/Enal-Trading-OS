import Link from "next/link";
import { KPICard } from "@enaltrading/ui";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold">Enal Trading OS</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/dashboard" className="text-gray-700 hover:text-gray-900">Dashboard</Link>
              <Link href="/market" className="text-gray-700 hover:text-gray-900">Market</Link>
              <Link href="/portfolio" className="text-gray-700 hover:text-gray-900">Portfolio</Link>
              <Link href="/trading" className="text-gray-700 hover:text-gray-900">Trading</Link>
              <Link href="/risk" className="text-gray-700 hover:text-gray-900">Risk</Link>
              <Link href="/automation" className="text-gray-700 hover:text-gray-900">Automation</Link>
              <Link href="/ai" className="text-gray-700 hover:text-gray-900">AI</Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-2">Welcome to Enal Trading OS</h2>
          <p className="text-gray-600">AI Operating System for Financial Intelligence</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KPICard label="Portfolio Value" value="$0.00" />
          <KPICard label="Total P&L" value="$0.00" change={0} changeLabel="today" />
          <KPICard label="Open Positions" value={0} />
          <KPICard label="Risk Exposure" value="0%" />
        </div>
      </main>
    </div>
  );
}
