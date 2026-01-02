import yfinance as yf
from sqlalchemy import create_engine, Float, BIGINT, TEXT, TIMESTAMP, MetaData, Table, Column, PrimaryKeyConstraint
import pandas as pd
import argparse


def fetch_price(ticker, resolution, period) -> pd.DataFrame:
    dat = yf.Ticker(ticker)
    historical_data = dat.history(period=period, interval=resolution)

    historical_data = historical_data.copy()
    historical_data['symbol'] = ticker

    historical_data = historical_data.reset_index()

    # Rename columns to match database schema (lowercase with underscores)
    # yfinance uses 'Datetime' for intraday, 'Date' for daily+
    rename_map = {
        'Datetime': 'datetime',
        'Date': 'datetime',
        'Open': 'open',
        'High': 'high',
        'Low': 'low',
        'Close': 'close',
        'Volume': 'volume',
        'Dividends': 'dividends',
        'Stock Splits': 'stock_splits'
    }
    historical_data = historical_data.rename(columns=rename_map)

    # Convert datetime to UTC and remove timezone info for TIMESTAMP (without timezone) column
    if historical_data['datetime'].dt.tz is not None:
        historical_data['datetime'] = historical_data['datetime'].dt.tz_convert(
            'UTC').dt.tz_localize(None)

    print("historical Data:")
    print(historical_data)

    return historical_data


def main():
    parser = argparse.ArgumentParser(description='Fetch price data for a ticker and store in database')
    parser.add_argument('ticker', type=str, help='Ticker symbol (e.g., AAPL, TSLA, MSFT)')
    args = parser.parse_args()

    ticker = args.ticker.upper()

    engine = create_engine(
        'postgresql://user:password@localhost:5432/devdb')

    # Map table suffix to (yfinance_interval, max_period)
    # yfinance limits: 1m=7d, 2m-60m=60d, 1h=730d, 1d+=max
    resolution_config = {
        "1m": ("1m", "7d"),
        "2m": ("2m", "60d"),
        "5m": ("5m", "60d"),
        "15m": ("15m", "60d"),
        "30m": ("30m", "60d"),
        "60m": ("60m", "60d"),
        "1d": ("1d", "max"),
        "1w": ("1wk", "max"),  # yfinance uses "1wk" not "1w"
        "1mo": ("1mo", "max"),
    }

    metadata = MetaData()

    print(f"Fetching all resolutions for {ticker}...")
    print("-" * 50)

    for table_suffix, (yf_interval, period) in resolution_config.items():
        table_name = f'prices{table_suffix}'

        prices_table = Table(table_name, metadata,
                             Column('symbol', TEXT, nullable=False),
                             Column('datetime', TIMESTAMP(
                                 timezone=False), nullable=False),
                             Column('open', Float, nullable=True),
                             Column('high', Float, nullable=True),
                             Column('low', Float, nullable=True),
                             Column('close', Float, nullable=True),
                             Column('volume', BIGINT, nullable=True),
                             Column('dividends', Float, nullable=True),
                             Column('stock_splits', Float, nullable=True),
                             PrimaryKeyConstraint('symbol', 'datetime')
                             )

        # Don't drop/recreate tables, just use existing ones
        metadata.create_all(engine, tables=[prices_table])

        # Fetch and insert the data
        print(f"Fetching {yf_interval} data for {ticker} (period={period})...")
        price_data = fetch_price(ticker, yf_interval, period)
        price_data.to_sql(table_name, engine, if_exists='append', index=False)
        print(f"Inserted {len(price_data)} rows into {table_name}")
        print("-" * 50)

    print(f"✓ Successfully fetched all data for {ticker}")


if __name__ == "__main__":
    main()
