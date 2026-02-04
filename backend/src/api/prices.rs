use crate::api::auth::is_free_tier;
use crate::api::scramble::scramble_prices;
use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::get_prices_for_symbol;
use crate::indicators::{
    adx::Adx, atr::Atr, bollinger_bands::BollingerBands, ema::Ema,
    fibonacci_retracement::FibonacciRetracement, macd::Macd, pivot_points::PivotPoints, rsi::Rsi,
    sma::Sma, vwma::Vwma,
};
use axum::{extract::Query, extract::State, http::HeaderMap, routing::get, Router};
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
    #[serde(skip_serializing_if = "Option::is_none")]
    pub macd: Option<MacdData>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bollinger_bands: Option<BollingerBandsData>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pivot_points: Option<PivotPointsData>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fibonacci: Option<FibonacciData>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub atr: Option<HashMap<usize, Vec<Option<f64>>>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub adx: Option<AdxData>,
}

#[derive(Debug, Serialize)]
pub struct MacdData {
    pub line: Vec<Option<f64>>,
    pub signal: Vec<Option<f64>>,
    pub histogram: Vec<Option<f64>>,
    pub fast: usize,
    pub slow: usize,
    pub signal_period: usize,
}

#[derive(Debug, Serialize)]
pub struct BollingerBandsData {
    pub upper: Vec<Option<f64>>,
    pub lower: Vec<Option<f64>>,
    pub period: usize,
    pub std_dev: f64,
}

#[derive(Debug, Serialize)]
pub struct PivotPointsData {
    pub pp: Vec<Option<f64>>,
    pub s1: Vec<Option<f64>>,
    pub s2: Vec<Option<f64>>,
    pub r1: Vec<Option<f64>>,
    pub r2: Vec<Option<f64>>,
    pub bars_per_period: usize,
}

#[derive(Debug, Serialize)]
pub struct FibonacciData {
    pub fib_0: Vec<Option<f64>>,
    pub fib_236: Vec<Option<f64>>,
    pub fib_382: Vec<Option<f64>>,
    pub fib_500: Vec<Option<f64>>,
    pub fib_618: Vec<Option<f64>>,
    pub fib_786: Vec<Option<f64>>,
    pub fib_1000: Vec<Option<f64>>,
    pub lookback: usize,
}

#[derive(Debug, Serialize)]
pub struct AdxData {
    pub adx: Vec<Option<f64>>,
    pub plus_di: Vec<Option<f64>>,
    pub minus_di: Vec<Option<f64>>,
    pub period: usize,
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
    Macd(usize, usize, usize),          // fast, slow, signal
    BollingerBands(usize, f64),         // period, std_dev
    PivotPoints(usize),                 // bars_per_period
    Fibonacci(usize),                   // lookback
    Atr(usize),                         // period
    Adx(usize),                         // period
}

fn parse_indicators(indicator_str: &str) -> Vec<IndicatorRequest> {
    indicator_str
        .split(',')
        .filter_map(|s| {
            let parts: Vec<&str> = s.trim().split(':').collect();
            if parts.is_empty() {
                return None;
            }
            match parts[0].to_lowercase().as_str() {
                "sma" if parts.len() == 2 => {
                    let param: usize = parts[1].parse().ok()?;
                    Some(IndicatorRequest::Sma(param))
                }
                "ema" if parts.len() == 2 => {
                    let param: usize = parts[1].parse().ok()?;
                    Some(IndicatorRequest::Ema(param))
                }
                "vwma" if parts.len() == 2 => {
                    let param: usize = parts[1].parse().ok()?;
                    Some(IndicatorRequest::Vwma(param))
                }
                "rsi" if parts.len() == 2 => {
                    let param: usize = parts[1].parse().ok()?;
                    Some(IndicatorRequest::Rsi(param))
                }
                "macd" => {
                    // Format: macd:12:26:9 or macd (defaults)
                    let fast = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(12);
                    let slow = parts.get(2).and_then(|s| s.parse().ok()).unwrap_or(26);
                    let signal = parts.get(3).and_then(|s| s.parse().ok()).unwrap_or(9);
                    Some(IndicatorRequest::Macd(fast, slow, signal))
                }
                "bb" | "bollinger" => {
                    // Format: bb:20:2.0 or bb:20 (default std_dev=2.0)
                    let period = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(20);
                    let std_dev = parts.get(2).and_then(|s| s.parse().ok()).unwrap_or(2.0);
                    Some(IndicatorRequest::BollingerBands(period, std_dev))
                }
                "pivot" | "pivots" => {
                    // Format: pivot:24 (bars per period)
                    let bars_per_period = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(24);
                    Some(IndicatorRequest::PivotPoints(bars_per_period))
                }
                "fib" | "fibonacci" => {
                    // Format: fib:50 (lookback)
                    let lookback = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(50);
                    Some(IndicatorRequest::Fibonacci(lookback))
                }
                "atr" if parts.len() >= 1 => {
                    let period = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(14);
                    Some(IndicatorRequest::Atr(period))
                }
                "adx" if parts.len() >= 1 => {
                    let period = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(14);
                    Some(IndicatorRequest::Adx(period))
                }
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
    let mut atr_results: HashMap<usize, Vec<Option<f64>>> = HashMap::new();

    // Create indicator instances
    let mut smas: HashMap<usize, Sma> = HashMap::new();
    let mut emas: HashMap<usize, Ema> = HashMap::new();
    let mut vwmas: HashMap<usize, Vwma> = HashMap::new();
    let mut rsis: HashMap<usize, Rsi> = HashMap::new();
    let mut atrs: HashMap<usize, Atr> = HashMap::new();

    // New indicator instances (single instances)
    let mut macd_instance: Option<(Macd, usize, usize, usize)> = None;
    let mut bb_instance: Option<(BollingerBands, usize, f64)> = None;
    let mut pivot_instance: Option<(PivotPoints, usize)> = None;
    let mut fib_instance: Option<(FibonacciRetracement, usize)> = None;
    let mut adx_instance: Option<(Adx, usize)> = None;

    // New result containers
    let mut macd_line: Vec<Option<f64>> = Vec::new();
    let mut macd_signal: Vec<Option<f64>> = Vec::new();
    let mut macd_histogram: Vec<Option<f64>> = Vec::new();
    let mut bb_upper: Vec<Option<f64>> = Vec::new();
    let mut bb_lower: Vec<Option<f64>> = Vec::new();
    let mut pivot_pp: Vec<Option<f64>> = Vec::new();
    let mut pivot_s1: Vec<Option<f64>> = Vec::new();
    let mut pivot_s2: Vec<Option<f64>> = Vec::new();
    let mut pivot_r1: Vec<Option<f64>> = Vec::new();
    let mut pivot_r2: Vec<Option<f64>> = Vec::new();
    let mut fib_0: Vec<Option<f64>> = Vec::new();
    let mut fib_236: Vec<Option<f64>> = Vec::new();
    let mut fib_382: Vec<Option<f64>> = Vec::new();
    let mut fib_500: Vec<Option<f64>> = Vec::new();
    let mut fib_618: Vec<Option<f64>> = Vec::new();
    let mut fib_786: Vec<Option<f64>> = Vec::new();
    let mut fib_1000: Vec<Option<f64>> = Vec::new();
    let mut adx_adx: Vec<Option<f64>> = Vec::new();
    let mut adx_plus_di: Vec<Option<f64>> = Vec::new();
    let mut adx_minus_di: Vec<Option<f64>> = Vec::new();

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
            IndicatorRequest::Atr(period) => {
                atrs.entry(*period).or_insert_with(|| Atr::new(*period));
                atr_results.entry(*period).or_default();
            }
            IndicatorRequest::Macd(fast, slow, signal) => {
                macd_instance = Some((Macd::new(*fast, *slow, *signal), *fast, *slow, *signal));
            }
            IndicatorRequest::BollingerBands(period, std_dev) => {
                bb_instance = Some((BollingerBands::new(*period, *std_dev), *period, *std_dev));
            }
            IndicatorRequest::PivotPoints(bars_per_period) => {
                pivot_instance = Some((PivotPoints::new(*bars_per_period), *bars_per_period));
            }
            IndicatorRequest::Fibonacci(lookback) => {
                fib_instance = Some((FibonacciRetracement::new(*lookback), *lookback));
            }
            IndicatorRequest::Adx(period) => {
                adx_instance = Some((Adx::new(*period), *period));
            }
        }
    }

    // Calculate indicators for each price bar
    for price in prices {
        let high = price.high;
        let low = price.low;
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

        // Update and collect ATR values
        for (period, atr) in atrs.iter_mut() {
            atr.update(high, low, close);
            atr_results.get_mut(period).unwrap().push(atr.value());
        }

        // Update MACD
        if let Some((ref mut macd, _, _, _)) = macd_instance {
            macd.update(close);
            macd_line.push(macd.macd_line());
            macd_signal.push(macd.signal_line());
            macd_histogram.push(macd.histogram());
        }

        // Update Bollinger Bands
        if let Some((ref mut bb, _, _)) = bb_instance {
            bb.update(close);
            bb_upper.push(bb.upper_band());
            bb_lower.push(bb.lower_band());
        }

        // Update Pivot Points
        if let Some((ref mut pivot, _)) = pivot_instance {
            pivot.update(high, low, close);
            pivot_pp.push(pivot.pp());
            pivot_s1.push(pivot.s1());
            pivot_s2.push(pivot.s2());
            pivot_r1.push(pivot.r1());
            pivot_r2.push(pivot.r2());
        }

        // Update Fibonacci
        if let Some((ref mut fib, _)) = fib_instance {
            fib.update(high, low);
            fib_0.push(fib.fib_0());
            fib_236.push(fib.fib_236());
            fib_382.push(fib.fib_382());
            fib_500.push(fib.fib_500());
            fib_618.push(fib.fib_618());
            fib_786.push(fib.fib_786());
            fib_1000.push(fib.fib_1000());
        }

        // Update ADX
        if let Some((ref mut adx, _)) = adx_instance {
            adx.update(high, low, close);
            adx_adx.push(adx.adx());
            adx_plus_di.push(adx.plus_di());
            adx_minus_di.push(adx.minus_di());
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
        atr: if atr_results.is_empty() {
            None
        } else {
            Some(atr_results)
        },
        macd: macd_instance.map(|(_, fast, slow, signal_period)| MacdData {
            line: macd_line,
            signal: macd_signal,
            histogram: macd_histogram,
            fast,
            slow,
            signal_period,
        }),
        bollinger_bands: bb_instance.map(|(_, period, std_dev)| BollingerBandsData {
            upper: bb_upper,
            lower: bb_lower,
            period,
            std_dev,
        }),
        pivot_points: pivot_instance.map(|(_, bars_per_period)| PivotPointsData {
            pp: pivot_pp,
            s1: pivot_s1,
            s2: pivot_s2,
            r1: pivot_r1,
            r2: pivot_r2,
            bars_per_period,
        }),
        fibonacci: fib_instance.map(|(_, lookback)| FibonacciData {
            fib_0,
            fib_236,
            fib_382,
            fib_500,
            fib_618,
            fib_786,
            fib_1000,
            lookback,
        }),
        adx: adx_instance.map(|(_, period)| AdxData {
            adx: adx_adx,
            plus_di: adx_plus_di,
            minus_di: adx_minus_di,
            period,
        }),
    }
}

pub fn prices_router() -> Router<Pool> {
    Router::new().route("/prices", get(get_prices))
}
