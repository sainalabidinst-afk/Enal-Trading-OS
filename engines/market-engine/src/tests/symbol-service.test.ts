import { describe, it, expect, beforeEach } from "vitest";
import { SymbolService } from "../symbol-service";

const createMockEventBus = () => ({
  publish: async () => {},
  subscribe: () => Promise.resolve(() => {}),
});

describe("SymbolService", () => {
  let service: SymbolService;

  beforeEach(() => {
    service = new SymbolService(createMockEventBus());
  });

  describe("createSymbol", () => {
    it("should create a symbol with default values", async () => {
      const symbol = await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });

      expect(symbol.id).toBeDefined();
      expect(symbol.ticker).toBe("AAPL");
      expect(symbol.lotSize).toBe(1);
      expect(symbol.tickSize).toBe(0.01);
      expect(symbol.isActive).toBe(true);
    });

    it("should create a symbol with custom values", async () => {
      const symbol = await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
        lotSize: 100,
        tickSize: 0.001,
      });

      expect(symbol.lotSize).toBe(100);
      expect(symbol.tickSize).toBe(0.001);
    });

    it("should throw error for duplicate ticker", async () => {
      await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });

      await expect(
        service.createSymbol({
          ticker: "AAPL",
          name: "Apple Inc.",
          exchange: "NASDAQ",
          assetClass: "equity",
          currency: "USD",
        })
      ).rejects.toThrow("Symbol AAPL already exists");
    });
  });

  describe("getSymbol", () => {
    it("should get symbol by id", async () => {
      const created = await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });

      const symbol = await service.getSymbol(created.id);
      expect(symbol.id).toBe(created.id);
      expect(symbol.ticker).toBe("AAPL");
    });

    it("should throw error for non-existent symbol", async () => {
      await expect(service.getSymbol("non-existent")).rejects.toThrow("Symbol not found");
    });
  });

  describe("getSymbolByTicker", () => {
    it("should get symbol by ticker", async () => {
      await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });

      const symbol = await service.getSymbolByTicker("AAPL");
      expect(symbol.ticker).toBe("AAPL");
    });
  });

  describe("listSymbols", () => {
    beforeEach(async () => {
      await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });
      await service.createSymbol({
        ticker: "GOOGL",
        name: "Alphabet Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });
    });

    it("should list all symbols", async () => {
      const result = await service.listSymbols();
      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    it("should filter by exchange", async () => {
      const result = await service.listSymbols({ exchange: "NASDAQ" });
      expect(result.data).toHaveLength(2);
    });

    it("should paginate results", async () => {
      const result = await service.listSymbols({ page: 1, pageSize: 1 });
      expect(result.data).toHaveLength(1);
      expect(result.totalPages).toBe(2);
    });
  });

  describe("updateSymbol", () => {
    it("should update symbol", async () => {
      const created = await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });

      const updated = await service.updateSymbol(created.id, { name: "Apple Inc. Updated" });
      expect(updated.name).toBe("Apple Inc. Updated");
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(created.updatedAt.getTime());
    });
  });

  describe("deleteSymbol", () => {
    it("should delete symbol", async () => {
      const created = await service.createSymbol({
        ticker: "AAPL",
        name: "Apple Inc.",
        exchange: "NASDAQ",
        assetClass: "equity",
        currency: "USD",
      });

      await service.deleteSymbol(created.id);
      await expect(service.getSymbol(created.id)).rejects.toThrow("Symbol not found");
    });
  });
});
