import { describe, it, expect } from "vitest";
import { getTotalFillQuantity, getAverageFillPrice } from "../domain/fill";

describe("getTotalFillQuantity", () => {
  it("should return 0 for empty array", () => {
    expect(getTotalFillQuantity([])).toBe(0);
  });

  it("should sum quantities", () => {
    const fills = [
      { quantity: 50, price: 150 },
      { quantity: 30, price: 151 },
      { quantity: 20, price: 149 },
    ];
    expect(getTotalFillQuantity(fills)).toBe(100);
  });

  it("should handle single fill", () => {
    expect(getTotalFillQuantity([{ quantity: 100, price: 150 }])).toBe(100);
  });
});

describe("getAverageFillPrice", () => {
  it("should return 0 for empty array", () => {
    expect(getAverageFillPrice([])).toBe(0);
  });

  it("should return price for single fill", () => {
    expect(getAverageFillPrice([{ quantity: 100, price: 150 }])).toBe(150);
  });

  it("should calculate weighted average", () => {
    const fills = [
      { quantity: 50, price: 150 },
      { quantity: 50, price: 160 },
    ];
    expect(getAverageFillPrice(fills)).toBe(155);
  });

  it("should handle uneven quantities", () => {
    const fills = [
      { quantity: 25, price: 150 },
      { quantity: 75, price: 160 },
    ];
    expect(getAverageFillPrice(fills)).toBeCloseTo(157.5);
  });

  it("should handle many fills", () => {
    const fills = Array.from({ length: 100 }, (_, i) => ({
      quantity: 1,
      price: 100 + i,
    }));
    const expected = (100 + 199) / 2;
    expect(getAverageFillPrice(fills)).toBeCloseTo(expected);
  });
});
