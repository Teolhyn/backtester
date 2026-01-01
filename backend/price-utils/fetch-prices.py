import yfinance as yf
from sqlalchemy import create_engine, Float, BIGINT, TEXT, TIMESTAMP, MetaData, Table, Column, PrimaryKeyConstraint
import pandas as pd


def fetch_price(ticker) -> pd.DataFrame:
    dat = yf.Ticker(ticker)
    historical_data = dat.history(period="1mo", interval="5m")

    historical_data = historical_data.copy()
    historical_data['symbol'] = ticker

    historical_data = historical_data.reset_index()

    # Rename columns to match database schema (lowercase with underscores)
    historical_data = historical_data.rename(columns={
        'Datetime': 'datetime',
        'Open': 'open',
        'High': 'high',
        'Low': 'low',
        'Close': 'close',
        'Volume': 'volume',
        'Dividends': 'dividends',
        'Stock Splits': 'stock_splits'
    })

    # Convert datetime to UTC and remove timezone info for TIMESTAMP (without timezone) column
    historical_data['datetime'] = historical_data['datetime'].dt.tz_convert('UTC').dt.tz_localize(None)

    print("historical Data:")
    print(historical_data)

    return historical_data


def main():
    engine = create_engine(
        'postgresql://user:password@localhost:5432/devdb')

    # Define the table schema explicitly with primary key
    # Using TIMESTAMP (without timezone) - datetimes are converted to UTC above
    # Using Float (DOUBLE PRECISION) for price columns for performance
    metadata = MetaData()
    prices_table = Table('prices', metadata,
        Column('symbol', TEXT, nullable=False),
        Column('datetime', TIMESTAMP(timezone=False), nullable=False),
        Column('open', Float, nullable=True),
        Column('high', Float, nullable=True),
        Column('low', Float, nullable=True),
        Column('close', Float, nullable=True),
        Column('volume', BIGINT, nullable=True),
        Column('dividends', Float, nullable=True),
        Column('stock_splits', Float, nullable=True),
        PrimaryKeyConstraint('symbol', 'datetime')
    )

    # Drop and recreate the table with the correct schema
    metadata.drop_all(engine, tables=[prices_table])
    metadata.create_all(engine, tables=[prices_table])

    # Fetch and insert the data
    price_data = fetch_price("AAPL")
    price_data.to_sql('prices', engine, if_exists='append', index=False)


if __name__ == "__main__":
    main()
