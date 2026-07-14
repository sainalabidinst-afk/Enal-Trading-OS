import React from "react";
import { Card } from "./card";
import { Badge } from "./badge";

export interface KPICardProps {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
}

export function KPICard({ label, value, change, changeLabel }: KPICardProps) {
  const changeColor = change && change > 0 ? "text-green-600" : change && change < 0 ? "text-red-600" : "text-gray-500";

  return (
    <Card title={label}>
      <div className="text-2xl font-bold">{value}</div>
      {change !== undefined && (
        <div className={`text-sm ${changeColor}`}>
          {change > 0 ? "+" : ""}
          {change} {changeLabel || ""}
        </div>
      )}
    </Card>
  );
}
