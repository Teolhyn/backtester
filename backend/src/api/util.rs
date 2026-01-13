use crate::models::Price;
use chrono::NaiveDateTime;
use deadpool_diesel::postgres::Pool;
use diesel::prelude::*;
use serde::Serialize;

#[derive(Serialize)]
pub struct DateRange {
    pub min: String,
    pub max: String,
}

pub async fn get_prices_for_symbol(
    pool: &Pool,
    ticker: &str,
    resolution: &str,
    start_date: Option<NaiveDateTime>,
    end_date: Option<NaiveDateTime>,
) -> Result<Vec<Price>, String> {
    let ticker = ticker.to_string();
    let resolution = resolution.to_string();

    let conn = pool
        .get()
        .await
        .map_err(|e| format!("Failed to get connection: {}", e))?;

    let result = conn
        .interact(move |conn| match resolution.as_str() {
            "1m" => {
                use crate::schema::prices1m::dsl::*;
                let mut query = prices1m.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "2m" => {
                use crate::schema::prices2m::dsl::*;
                let mut query = prices2m.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "5m" => {
                use crate::schema::prices5m::dsl::*;
                let mut query = prices5m.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "15m" => {
                use crate::schema::prices15m::dsl::*;
                let mut query = prices15m.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "30m" => {
                use crate::schema::prices30m::dsl::*;
                let mut query = prices30m.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "60m" => {
                use crate::schema::prices60m::dsl::*;
                let mut query = prices60m.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "1d" => {
                use crate::schema::prices1d::dsl::*;
                let mut query = prices1d.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "1w" => {
                use crate::schema::prices1w::dsl::*;
                let mut query = prices1w.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            "1mo" => {
                use crate::schema::prices1mo::dsl::*;
                let mut query = prices1mo.filter(symbol.eq(&ticker)).into_boxed();

                if let Some(start) = start_date {
                    query = query.filter(datetime.ge(start));
                }
                if let Some(end) = end_date {
                    query = query.filter(datetime.le(end));
                }

                query.order(datetime.asc()).load::<Price>(conn)
            }
            _ => Err(diesel::result::Error::NotFound),
        })
        .await
        .map_err(|e| format!("Connection pool error: {}", e))?
        .map_err(|e| format!("Database error: {}", e))?;

    Ok(result)
}

pub async fn get_available_resolutions(pool: &Pool, ticker: &str) -> Result<Vec<String>, String> {
    let ticker = ticker.to_string();

    let conn = pool
        .get()
        .await
        .map_err(|e| format!("Failed to get connection: {}", e))?;

    let resolutions = conn
        .interact(move |conn| {
            let mut available = Vec::new();
            let all_resolutions = vec!["1m", "2m", "5m", "15m", "30m", "60m", "1d", "1w", "1mo"];

            for res in all_resolutions {
                let has_data = match res {
                    "1m" => {
                        use crate::schema::prices1m::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices1m.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "2m" => {
                        use crate::schema::prices2m::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices2m.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "5m" => {
                        use crate::schema::prices5m::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices5m.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "15m" => {
                        use crate::schema::prices15m::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices15m.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "30m" => {
                        use crate::schema::prices30m::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices30m.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "60m" => {
                        use crate::schema::prices60m::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices60m.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "1d" => {
                        use crate::schema::prices1d::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices1d.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "1w" => {
                        use crate::schema::prices1w::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices1w.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    "1mo" => {
                        use crate::schema::prices1mo::dsl::*;
                        diesel::dsl::select(diesel::dsl::exists(
                            prices1mo.filter(symbol.eq(&ticker)),
                        ))
                        .get_result::<bool>(conn)
                        .unwrap_or(false)
                    }
                    _ => false,
                };

                if has_data {
                    available.push(res.to_string());
                }
            }

            available
        })
        .await
        .map_err(|e| format!("Connection pool error: {}", e))?;

    Ok(resolutions)
}

pub async fn get_date_range(
    pool: &Pool,
    ticker: &str,
    resolution: &str,
) -> Result<Option<DateRange>, String> {
    use diesel::dsl::{max, min};

    let ticker = ticker.to_string();
    let resolution = resolution.to_string();

    let conn = pool
        .get()
        .await
        .map_err(|e| format!("Failed to get connection: {}", e))?;

    let result = conn
        .interact(move |conn| {
            let query_result: Option<(Option<NaiveDateTime>, Option<NaiveDateTime>)> =
                match resolution.as_str() {
                    "1m" => {
                        use crate::schema::prices1m::dsl::*;
                        prices1m
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "2m" => {
                        use crate::schema::prices2m::dsl::*;
                        prices2m
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "5m" => {
                        use crate::schema::prices5m::dsl::*;
                        prices5m
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "15m" => {
                        use crate::schema::prices15m::dsl::*;
                        prices15m
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "30m" => {
                        use crate::schema::prices30m::dsl::*;
                        prices30m
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "60m" => {
                        use crate::schema::prices60m::dsl::*;
                        prices60m
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "1d" => {
                        use crate::schema::prices1d::dsl::*;
                        prices1d
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "1w" => {
                        use crate::schema::prices1w::dsl::*;
                        prices1w
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    "1mo" => {
                        use crate::schema::prices1mo::dsl::*;
                        prices1mo
                            .filter(symbol.eq(&ticker))
                            .select((min(datetime), max(datetime)))
                            .first(conn)
                            .ok()
                    }
                    _ => None,
                };

            query_result.and_then(|(min_dt, max_dt)| match (min_dt, max_dt) {
                (Some(min_val), Some(max_val)) => Some(DateRange {
                    min: min_val.format("%Y-%m-%d").to_string(),
                    max: max_val.format("%Y-%m-%d").to_string(),
                }),
                _ => None,
            })
        })
        .await
        .map_err(|e| format!("Connection pool error: {}", e))?;

    Ok(result)
}

pub async fn get_available_symbols(pool: &Pool) -> Result<Vec<String>, String> {
    use crate::schema::prices1d::dsl::*;

    let conn = pool
        .get()
        .await
        .map_err(|e| format!("Failed to get connection: {}", e))?;

    let symbols = conn
        .interact(|conn| prices1d.select(symbol).distinct().load::<String>(conn))
        .await
        .map_err(|e| format!("Connection pool error: {}", e))?
        .map_err(|e| format!("Database error: {}", e))?;

    Ok(symbols)
}
