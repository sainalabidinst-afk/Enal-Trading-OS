import React from "react";

export interface BadgeProps {
  children: React.ReactNode;
  color?: "green" | "red" | "yellow" | "gray";
}

export function Badge({ children, color = "gray" }: BadgeProps) {
  const colors = {
    green: "bg-green-100 text-green-800",
    red: "bg-red-100 text-red-800",
    yellow: "bg-yellow-100 text-yellow-800",
    gray: "bg-gray-100 text-gray-800",
  };

  return <span className={`inline-block px-2 py-1 text-xs font-medium rounded ${colors[color]}`}>{children}</span>;
}
