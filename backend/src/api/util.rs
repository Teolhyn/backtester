use chrono::NaiveDateTime;
use diesel::prelude::*;
use dotenvy::dotenv;
use serde::Serialize;
use std::env;

use crate::models::Price;

pub fn establish_connection() -> PgConnection {
    dotenv().ok();

    let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    PgConnection::establish(&database_url)
        .unwrap_or_else(|_| panic!("Error connecting to {}", database_url))
}

#[derive(Serialize)]
pub struct DateRange {
    pub min: String,
    pub max: String,
}

pub fn get_prices_for_symbol(ticker: &str, resolution: &str, start_date: Option<NaiveDateTime>, end_date: Option<NaiveDateTime>) -> Vec<Price> {
    let mut db = establish_connection();

    match resolution {
        "1m" => {
            use crate::schema::prices1m::dsl::*;
            let mut query = prices1m
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "2m" => {
            use crate::schema::prices2m::dsl::*;
            let mut query = prices2m
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "5m" => {
            use crate::schema::prices5m::dsl::*;
            let mut query = prices5m
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "15m" => {
            use crate::schema::prices15m::dsl::*;
            let mut query = prices15m
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "30m" => {
            use crate::schema::prices30m::dsl::*;
            let mut query = prices30m
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "60m" => {
            use crate::schema::prices60m::dsl::*;
            let mut query = prices60m
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "1d" => {
            use crate::schema::prices1d::dsl::*;
            let mut query = prices1d
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "1w" => {
            use crate::schema::prices1w::dsl::*;
            let mut query = prices1w
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        "1mo" => {
            use crate::schema::prices1mo::dsl::*;
            let mut query = prices1mo
                .filter(symbol.eq(ticker))
                .into_boxed();

            if let Some(start) = start_date {
                query = query.filter(datetime.ge(start));
            }
            if let Some(end) = end_date {
                query = query.filter(datetime.le(end));
            }

            query.order(datetime.asc()).load::<Price>(&mut db).expect("Error loading prices")
        }
        _ => panic!("Invalid resolution: {}", resolution),
    }
}

pub fn get_available_resolutions(ticker: &str) -> Vec<String> {
    let mut db = establish_connection();
    let mut resolutions = Vec::new();

    let all_resolutions = vec!["1m", "2m", "5m", "15m", "30m", "60m", "1d", "1w", "1mo"];

    for res in all_resolutions {
        let has_data = match res {
            "1m" => {
                use crate::schema::prices1m::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices1m.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "2m" => {
                use crate::schema::prices2m::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices2m.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "5m" => {
                use crate::schema::prices5m::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices5m.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "15m" => {
                use crate::schema::prices15m::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices15m.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "30m" => {
                use crate::schema::prices30m::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices30m.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "60m" => {
                use crate::schema::prices60m::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices60m.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "1d" => {
                use crate::schema::prices1d::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices1d.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "1w" => {
                use crate::schema::prices1w::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices1w.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            "1mo" => {
                use crate::schema::prices1mo::dsl::*;
                diesel::dsl::select(diesel::dsl::exists(
                    prices1mo.filter(symbol.eq(ticker))
                )).get_result::<bool>(&mut db).unwrap_or(false)
            }
            _ => false,
        };

        if has_data {
            resolutions.push(res.to_string());
        }
    }

    resolutions
}

pub fn get_date_range(ticker: &str, resolution: &str) -> Option<DateRange> {
    use diesel::dsl::{max, min};
    let mut db = establish_connection();

    let result: Option<(Option<NaiveDateTime>, Option<NaiveDateTime>)> = match resolution {
        "1m" => {
            use crate::schema::prices1m::dsl::*;
            prices1m
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "2m" => {
            use crate::schema::prices2m::dsl::*;
            prices2m
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "5m" => {
            use crate::schema::prices5m::dsl::*;
            prices5m
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "15m" => {
            use crate::schema::prices15m::dsl::*;
            prices15m
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "30m" => {
            use crate::schema::prices30m::dsl::*;
            prices30m
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "60m" => {
            use crate::schema::prices60m::dsl::*;
            prices60m
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "1d" => {
            use crate::schema::prices1d::dsl::*;
            prices1d
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "1w" => {
            use crate::schema::prices1w::dsl::*;
            prices1w
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        "1mo" => {
            use crate::schema::prices1mo::dsl::*;
            prices1mo
                .filter(symbol.eq(ticker))
                .select((min(datetime), max(datetime)))
                .first(&mut db)
                .ok()
        }
        _ => None,
    };

    result.and_then(|(min_dt, max_dt)| {
        match (min_dt, max_dt) {
            (Some(min_val), Some(max_val)) => Some(DateRange {
                min: min_val.format("%Y-%m-%d").to_string(),
                max: max_val.format("%Y-%m-%d").to_string(),
            }),
            _ => None,
        }
    })
}

pub fn get_available_symbols() -> Vec<String> {
    use crate::schema::prices1d::dsl::*;

    let mut db = establish_connection();

    prices1d
        .select(symbol)
        .distinct()
        .load::<String>(&mut db)
        .expect("Error loading symbols")
}
