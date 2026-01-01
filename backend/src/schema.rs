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
