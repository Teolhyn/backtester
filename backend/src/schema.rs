// @generated automatically by Diesel CLI.

diesel::table! {
    prices (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices15m (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices1d (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices1m (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices1mo (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices1w (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices2m (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices30m (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices5m (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    prices60m (symbol, datetime) {
        symbol -> Text,
        datetime -> Timestamp,
        open -> Nullable<Float8>,
        high -> Nullable<Float8>,
        low -> Nullable<Float8>,
        close -> Nullable<Float8>,
        volume -> Nullable<Int8>,
        dividends -> Nullable<Float8>,
        stock_splits -> Nullable<Float8>,
    }
}

diesel::table! {
    #[sql_name = "user"]
    users (id) {
        id -> Text,
        #[sql_name = "subscriptionTier"]
        subscription_tier -> Text,
    }
}

diesel::allow_tables_to_appear_in_same_query!(
    prices,
    prices15m,
    prices1d,
    prices1m,
    prices1mo,
    prices1w,
    prices2m,
    prices30m,
    prices5m,
    prices60m,
    users,
);
