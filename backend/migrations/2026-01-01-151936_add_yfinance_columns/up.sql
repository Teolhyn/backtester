DROP TABLE IF EXISTS prices;
CREATE TABLE prices (
    symbol TEXT NOT NULL,
    datetime TIMESTAMP NOT NULL,
    open DOUBLE PRECISION,
    high DOUBLE PRECISION,
    low DOUBLE PRECISION,
    close DOUBLE PRECISION,
    volume BIGINT,
    dividends DOUBLE PRECISION,
    stock_splits DOUBLE PRECISION,
    PRIMARY KEY(symbol, datetime)
);
