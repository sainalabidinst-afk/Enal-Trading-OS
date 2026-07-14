# Market Engine

**Tanggung Jawab:** Memahami pasar — bukan membuat keputusan.

## Certification Status

🟢 **Certified** — All 8 milestones implemented, Data Provider Abstraction added

## Endpoints

### Symbol Registry
- `GET /health` — Health check
- `POST /symbols` — Create symbol
- `GET /symbols` — List symbols (with pagination & filtering)
- `GET /symbols/{id}` — Get symbol by ID
- `PUT /symbols/{id}` — Update symbol
- `DELETE /symbols/{id}` — Delete symbol

### OHLC Engine
- `POST /ohlc/import` — Import OHLC candles
- `GET /symbols/{symbolId}/ohlc` — Get OHLC data (with filters)
- `GET /symbols/{symbolId}/ohlc/latest` — Get latest OHLC candle

### Tick Engine
- `POST /ticks/import` — Import ticks
- `GET /symbols/{symbolId}/ticks` — Get ticks (with filters)

### OrderBook Engine
- `POST /symbols/{symbolId}/orderbook` — Update orderbook
- `GET /symbols/{symbolId}/orderbook` — Get orderbook (with depth)

### Indicator Engine
- `GET /symbols/{symbolId}/indicators` — Get indicators (SMA, EMA, RSI)

### Pattern Engine
- `GET /symbols/{symbolId}/patterns` — Detect patterns

### Volatility Engine
- `GET /symbols/{symbolId}/volatility` — Get volatility metrics (ATR, StdDev, Realized Vol)

### Market State Engine
- `GET /symbols/{symbolId}/state` — Get market state
- `POST /symbols/{symbolId}/state` — Update market state
- `GET /symbols/{symbolId}/is-open` — Check if market is open

## Events Published

- `market.symbol.created`
- `market.symbol.updated`
- `market.symbol.deleted`
- `market.ohlc.updated`
- `market.tick.received`
- `market.orderbook.updated`
- `market.volatility.updated`
- `market.pattern.detected`

## Data Provider Abstraction

Market Engine menggunakan adapter pattern untuk data provider:

```
Market Engine
       │
       ▼
Market Data Adapter
       │
 ┌─────┼───────────────┐
 ▼     ▼               ▼
Mock  Polygon      AlphaVantage
       ▼
 Interactive Brokers
       ▼
 Binance
       ▼
 Yahoo Finance
```

Dengan begitu:
- Sprint 2 cukup memakai Mock Provider.
- Sprint 3 tinggal menambahkan provider nyata tanpa mengubah business logic.
- Unit test menjadi jauh lebih mudah karena provider bisa diganti dengan stub atau fake.

## Running

```bash
pnpm dev
```

## Testing

```bash
pnpm test
```
