use crate::api::auth::is_free_tier;
use crate::api::scramble::scramble_prices;
use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::get_prices_for_symbol;
use crate::indicators::{ema::Ema, rsi::Rsi, sma::Sma, vwma::Vwma};
use axum::{
    Router,
    extract::Query,
    extract::State,
    http::HeaderMap,
    routing::get,
};
use chrono::NaiveDate;
use deadpool_diesel::postgres::Pool;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Deserialize)]
pub struct PricesQuery {
    pub symbol: String,
    pub resolution: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub indicators: Option<String>, // Format: "sma:20,sma:50,ema:20,rsi:14"
}

#[derive(Debug, Serialize)]
pub struct PriceBar {
    pub datetime: String,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: i64,
}

#[derive(Debug, Serialize, Default)]
pub struct IndicatorData {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sma: Option<HashMap<usize, Vec<Option<f64>>>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ema: Option<HashMap<usize, Vec<Option<f64>>>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vwma: Option<HashMap<usize, Vec<Option<f64>>>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rsi: Option<HashMap<usize, Vec<Option<f64>>>>,
}

#[derive(Debug, Serialize)]
pub struct PricesResponse {
    pub prices: Vec<PriceBar>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub indicators: Option<IndicatorData>,
    #[serde(rename = "isScrambled")]
    pub is_scrambled: bool,
}

#[derive(Debug, Clone)]
enum IndicatorRequest {
    Sma(usize),
    Ema(usize),
    Vwma(usize),
    Rsi(usize),
}

fn parse_indicators(indicator_str: &str) -> Vec<IndicatorRequest> {
    indicator_str
        .split(',')
        .filter_map(|s| {
            let parts: Vec<&str> = s.trim().split(':').collect();
            if parts.len() != 2 {
                return None;
            }
            let param: usize = parts[1].parse().ok()?;
            match parts[0].to_lowercase().as_str() {
                "sma" => Some(IndicatorRequest::Sma(param)),
                "ema" => Some(IndicatorRequest::Ema(param)),
                "vwma" => Some(IndicatorRequest::Vwma(param)),
                "rsi" => Some(IndicatorRequest::Rsi(param)),
                _ => None,
            }
        })
        .collect()
}

async fn get_prices(
    State(pool): State<Pool>,
    headers: HeaderMap,
    Query(query): Query<PricesQuery>,
) -> Result<ApiResponse<PricesResponse>, ApiError> {
    // Check if user is on free tier
    let is_scrambled = is_free_tier(&pool, &headers).await;

    // Parse dates
    let start_date = query.start_date.as_ref().and_then(|s| {
        NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .ok()
            .and_then(|d| d.and_hms_opt(0, 0, 0))
    });
    let end_date = query.end_date.as_ref().and_then(|s| {
        NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .ok()
            .and_then(|d| d.and_hms_opt(23, 59, 59))
    });

    // Fetch prices from database
    let prices = get_prices_for_symbol(
        &pool,
        &query.symbol,
        &query.resolution,
        start_date,
        end_date,
    )
    .await
    .map_err(|_| ApiError::InternalServerError)?;

    // Scramble prices if user is on free tier
    let prices = if is_scrambled {
        scramble_prices(&prices)
    } else {
        prices
    };

    // Convert to response format
    let price_bars: Vec<PriceBar> = prices
        .iter()
        .filter_map(|p| {
            Some(PriceBar {
                datetime: p.datetime.format("%Y-%m-%dT%H:%M:%S").to_string(),
                open: p.open?,
                high: p.high?,
                low: p.low?,
                close: p.close?,
                volume: p.volume?,
            })
        })
        .collect();

    // Calculate indicators if requested (on potentially scrambled prices)
    let indicators = if let Some(indicator_str) = &query.indicators {
        if indicator_str.is_empty() {
            None
        } else {
            Some(calculate_indicators(&price_bars, indicator_str))
        }
    } else {
        None
    };

    Ok(ApiResponse::JsonData(PricesResponse {
        prices: price_bars,
        indicators,
        is_scrambled,
    }))
}

fn calculate_indicators(prices: &[PriceBar], indicator_str: &str) -> IndicatorData {
    let requests = parse_indicators(indicator_str);

    let mut sma_results: HashMap<usize, Vec<Option<f64>>> = HashMap::new();
    let mut ema_results: HashMap<usize, Vec<Option<f64>>> = HashMap::new();
    let mut vwma_results: HashMap<usize, Vec<Option<f64>>> = HashMap::new();
    let mut rsi_results: HashMap<usize, Vec<Option<f64>>> = HashMap::new();

    // Create indicator instances
    let mut smas: HashMap<usize, Sma> = HashMap::new();
    let mut emas: HashMap<usize, Ema> = HashMap::new();
    let mut vwmas: HashMap<usize, Vwma> = HashMap::new();
    let mut rsis: HashMap<usize, Rsi> = HashMap::new();

    for req in &requests {
        match req {
            IndicatorRequest::Sma(window) => {
                smas.entry(*window).or_insert_with(|| Sma::new(*window));
                sma_results.entry(*window).or_default();
            }
            IndicatorRequest::Ema(window) => {
                emas.entry(*window).or_insert_with(|| Ema::new(*window));
                ema_results.entry(*window).or_default();
            }
            IndicatorRequest::Vwma(window) => {
                vwmas.entry(*window).or_insert_with(|| Vwma::new(*window));
                vwma_results.entry(*window).or_default();
            }
            IndicatorRequest::Rsi(lookback) => {
                rsis.entry(*lookback).or_insert_with(|| Rsi::new(*lookback));
                rsi_results.entry(*lookback).or_default();
            }
        }
    }

    // Calculate indicators for each price bar
    for price in prices {
        let close = price.close;
        let volume = price.volume;

        // Update and collect SMA values
        for (window, sma) in smas.iter_mut() {
            sma.update(close);
            sma_results.get_mut(window).unwrap().push(sma.value());
        }

        // Update and collect EMA values
        for (window, ema) in emas.iter_mut() {
            ema.update(close);
            ema_results.get_mut(window).unwrap().push(ema.value());
        }

        // Update and collect VWMA values
        for (window, vwma) in vwmas.iter_mut() {
            vwma.update(close, volume as f64);
            vwma_results.get_mut(window).unwrap().push(vwma.value());
        }

        // Update and collect RSI values
        for (lookback, rsi) in rsis.iter_mut() {
            rsi.update(close);
            rsi_results.get_mut(lookback).unwrap().push(rsi.value());
        }
    }

    IndicatorData {
        sma: if sma_results.is_empty() {
            None
        } else {
            Some(sma_results)
        },
        ema: if ema_results.is_empty() {
            None
        } else {
            Some(ema_results)
        },
        vwma: if vwma_results.is_empty() {
            None
        } else {
            Some(vwma_results)
        },
        rsi: if rsi_results.is_empty() {
            None
        } else {
            Some(rsi_results)
        },
    }
}

pub fn prices_router() -> Router<Pool> {
    Router::new().route("/prices", get(get_prices))
}
