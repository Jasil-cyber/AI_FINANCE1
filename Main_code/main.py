from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
import os
import httpx
import yfinance as yf
import random
import time
import json

CRYPTO_TICKERS = {"BTC", "ETH", "DOGE", "SOL", "XRP", "BNB"}
COINGECKO_IDS = {
    "BTC": "bitcoin",
    "ETH": "ethereum",
    "DOGE": "dogecoin",
    "SOL": "solana",
    "XRP": "ripple",
    "BNB": "binancecoin",
}

app = FastAPI()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_current_price(symbol: str) -> float:
    ticker_data = yf.Ticker(symbol)

    try:
        last_price = ticker_data.fast_info.get("lastPrice")
        if last_price is not None and last_price == last_price:
            return float(last_price)
    except Exception:
        pass

    try:
        info = ticker_data.info
        for key in ("regularMarketPrice", "currentPrice", "previousClose"):
            price = info.get(key)
            if price is not None and price == price:
                return float(price)
    except Exception:
        pass

    for period in ("1d", "5d", "1mo"):
        hist = ticker_data.history(period=period)
        if not hist.empty:
            closes = hist["Close"].dropna()
            if not closes.empty:
                return float(closes.iloc[-1])

    raise Exception(f"No price data found for {symbol}")


def _dedupe_daily(points: list[dict]) -> list[dict]:
    by_date: dict[str, float] = {}
    for point in points:
        by_date[point["date"]] = point["price"]
    return [{"date": date, "price": by_date[date]} for date in sorted(by_date)]


def _trim_to_last_7_days(points: list[dict]) -> list[dict]:
    if len(points) <= 7:
        return points
    return points[-7:]


def get_price_history_7d(ticker: str, current_price: float | None = None) -> list[dict]:
    upper = ticker.upper()
    try:
        if upper in CRYPTO_TICKERS:
            coin_id = COINGECKO_IDS[upper]
            url = f"https://api.coingecko.com/api/v3/coins/{coin_id}/market_chart"
            with httpx.Client(timeout=10.0) as client:
                response = client.get(
                    url,
                    params={"vs_currency": "usd", "days": "7", "interval": "daily"},
                )
                response.raise_for_status()
                prices = response.json().get("prices", [])
            points = [
                {
                    "date": datetime.fromtimestamp(ts / 1000, tz=timezone.utc).strftime("%Y-%m-%d"),
                    "price": round(price, 2),
                }
                for ts, price in prices
            ]
        else:
            hist = yf.Ticker(upper).history(period="7d", interval="1d")
            if hist.empty:
                return []
            closes = hist["Close"].dropna()
            points = [
                {
                    "date": idx.strftime("%Y-%m-%d"),
                    "price": round(float(price), 2),
                }
                for idx, price in closes.items()
            ]

        points = _trim_to_last_7_days(_dedupe_daily(points))

        if current_price is not None and points:
            today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            if points[-1]["date"] == today:
                points[-1]["price"] = round(current_price, 2)
            else:
                points.append({"date": today, "price": round(current_price, 2)})
                points = _trim_to_last_7_days(points)

        return points
    except Exception as e:
        print(f"DEBUG Error fetching price history for {ticker}: {e}")
        return []


def market_technical_agent(ticker: str):
    try:
        is_crypto = ticker.upper() in CRYPTO_TICKERS
        symbol = f"{ticker.upper()}-USD" if is_crypto else ticker.upper()

        current_price = get_current_price(symbol)
        final_price = round(current_price, 2)
        print(f"DEBUG: Live price for {symbol}: {final_price}")

        rsi = random.uniform(30, 70)
        macd = random.uniform(-2, 2)

        return {
            "price": final_price,
            "rsi": round(rsi, 2),
            "macd": round(macd, 2),
            "signal": "OVERBOUGHT" if rsi > 60 else "OVERSOLD" if rsi < 40 else "NEUTRAL",
            "price_history": get_price_history_7d(ticker, final_price),
        }
    except Exception as e:
        print(f"DEBUG Error fetching {ticker}: {e}")
        raise

def news_sentiment_agent(ticker: str):
    sentiments = ["BULLISH", "BEARISH", "NEUTRAL"]
    weights = [0.4, 0.4, 0.2]
    sentiment = random.choices(sentiments, weights)[0]
    return {
        "sentiment": sentiment,
        "recent_articles_analyzed": random.randint(10, 100)
    }

def portfolio_agent(ticker: str, market_data, sentiment_data, decision_data, amount: float | None = None):
    risk_score = 50.0

    signal = market_data.get("signal", "NEUTRAL")
    if signal == "OVERBOUGHT":
        risk_score += 20
    elif signal == "OVERSOLD":
        risk_score -= 10

    sentiment = sentiment_data.get("sentiment", "NEUTRAL")
    if sentiment == "BEARISH":
        risk_score += 25
    elif sentiment == "BULLISH":
        risk_score -= 15

    decision = decision_data.get("decision", "HOLD")
    confidence = float(decision_data.get("confidence", 50.0))
    if decision == "SELL":
        risk_score += 30
    elif decision == "BUY":
        risk_score -= 20

    risk_score -= (confidence - 50) * 0.2
    risk_score = max(0.0, min(100.0, risk_score))

    if decision == "BUY":
        allocation_pct = 0.85 - (risk_score / 100) * 0.45
    elif decision == "SELL":
        allocation_pct = 0.15 - (risk_score / 100) * 0.1
    else:
        allocation_pct = 0.5 - (risk_score / 100) * 0.25

    allocation_pct = max(0.05, min(0.95, allocation_pct))

    if risk_score < 35:
        risk_level = "LOW"
    elif risk_score < 65:
        risk_level = "MODERATE"
    else:
        risk_level = "HIGH"

    price = market_data.get("price", 1)
    result = {
        "risk_level": risk_level,
        "risk_score": round(risk_score, 1),
        "recommended_allocation_pct": round(allocation_pct * 100, 1),
        "reasoning": (
            f"REX rates sentiment {sentiment.lower()}, ARIA signal is {signal.lower()}, "
            f"and NOVA recommends {decision} at {confidence}% confidence."
        ),
    }

    if amount is not None and amount > 0:
        invest_amount = round(amount * allocation_pct, 2)
        cash_reserve = round(amount - invest_amount, 2)
        shares = round(invest_amount / price, 4) if price > 0 else 0
        result.update({
            "budget": round(amount, 2),
            "invest_amount": invest_amount,
            "cash_reserve": cash_reserve,
            "shares": shares,
        })

    return result


def decision_agent(ticker: str, market_data, sentiment_data):
    try:
        prompt = f"""
        You are an AI Finance Decision Agent.
        Analyze the following data for {ticker}:
        Market Data: Price {market_data['price']}, RSI {market_data['rsi']}, MACD {market_data['macd']}, Technical Signal: {market_data['signal']}
        News Sentiment: {sentiment_data['sentiment']} based on {sentiment_data['recent_articles_analyzed']} articles.
        
        Respond ONLY in JSON format with exactly these two keys:
        - "decision": exactly one of "BUY", "SELL", or "HOLD"
        - "confidence": a number between 0 and 100 representing confidence percentage
        """
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
            temperature=0.3
        )
        
        result = json.loads(response.choices[0].message.content)
        return {
            "decision": result.get("decision", "HOLD").upper(),
            "confidence": round(float(result.get("confidence", 50.0)), 1)
        }
    except Exception as e:
        print("OpenAI API Error:", e)
        return {
            "decision": "HOLD",
            "confidence": 50.0
        }

@app.get("/analyze")
def analyze(ticker: str, amount: float | None = None):
    # Simulate processing time
    time.sleep(1.5)
    
    market_data = market_technical_agent(ticker)
    sentiment_data = news_sentiment_agent(ticker)
    decision_data = decision_agent(ticker, market_data, sentiment_data)
    portfolio_data = portfolio_agent(
        ticker, market_data, sentiment_data, decision_data, amount
    )
    
    return {
        "ticker": ticker.upper(),
        "market": market_data,
        "sentiment": sentiment_data,
        "decision": decision_data,
        "portfolio": portfolio_data,
    }
