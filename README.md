# AI Finance Assistant

A lightweight, multi-agent AI Finance Assistant MVP built for hackathons. This application features a real-time market data agent, a news sentiment agent, and an OpenAI-powered decision agent that synthesizes data to provide actionable investment advice.

## Features

- **Market Data Agent**: Fetches real-time, unscaled price data using `yfinance` for both traditional stocks and cryptocurrencies.
- **7-Day Price Chart**: Displays a 7-day price history chart using CoinGecko for crypto and `yfinance` for stocks.
- **Quick Tickers**: One-click chips for popular assets (AAPL, TSLA, NVDA, BTC, ETH, MSFT).
- **Portfolio Simulator**: Enter a budget (e.g. $1000) after analysis to get a risk-based allocation — how much to invest vs. keep as cash.
- **Decision Agent**: Powered by OpenAI (`gpt-3.5-turbo`), it analyzes market data and sentiment to output BUY/SELL/HOLD recommendations along with a confidence score.
- **Modern UI**: Features a sleek, responsive, glassmorphic dark-mode dashboard built with pure HTML, CSS, and JS.

## Prerequisites

- Python 3.9+
- An active OpenAI API Key (set via environment variable)

## Setup Instructions

### 1. Install Dependencies

Open your terminal in the project directory and install the required Python libraries using `pip`:

```bash
pip install fastapi uvicorn openai yfinance httpx
```

Create a `.env` file in the project root (copy from `.env.example`) and add your OpenAI API key:

```bash
OPENAI_API_KEY=your-openai-api-key-here
```

### 2. Run the Backend

The backend is built with FastAPI and is now located in the `Main_Code` folder. Start the development server by running this command from the root directory:

```bash
uvicorn Main_code.main:app --reload
```
*(Alternatively, you can `cd Main_Code` and run `uvicorn main:app --reload`)*

The server will start running at `http://127.0.0.1:8000`. Leave this terminal open and running in the background.

### 3. Open the Frontend

You do not need a web server for the frontend! Go into the `Main_Code` folder and open the `index.html` file in your preferred web browser. 

- You can double-click the `index.html` file in your file explorer.
- Or, if you are using VS Code, use the "Live Server" extension.

## Usage

1. Once the frontend is open in your browser, type a stock or crypto ticker into the search bar (e.g., `TSLA`, `AAPL`, `BTC`, `ETH`).
2. Click **Analyze**.
3. The UI will display a loading animation while the backend agents fetch real-time market data and query OpenAI for the final decision.
4. Review the results on the dashboard!

## Troubleshooting

- **Server Connection Error**: If the frontend displays an error about failing to fetch data, ensure your FastAPI backend is running properly in the terminal.
- **API Errors**: If the Decision Agent returns default values (HOLD, 50%), check the terminal running FastAPI for any OpenAI API or network errors.
