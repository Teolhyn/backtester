use log::info;
use rand::rng;
use rand::seq::SliceRandom;
use statrs::statistics::Statistics;
use std::collections::HashMap;
use std::time::Instant;

use crate::api::auth::is_free_tier;
use crate::api::scramble::scramble_prices;
use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::{get_date_range, get_prices_for_symbol};
use crate::expr::{EvalCtx, Expr, ExprPool, ExprRef, Value};
use crate::indicators::utils::{ChangeSource, IndicatorId, IndicatorStore};
use crate::models::Price;

use axum::{Json, Router, extract::State, http::HeaderMap, routing::post};
use chrono::{Duration, NaiveDate, NaiveDateTime};
use deadpool_diesel::postgres::Pool;
use serde::{Deserialize, Serialize};

#[derive(Debug)]
pub struct Strategy {
    expression_pool: ExprPool,
    entry_conditions: ExprRef,
    exit_conditions: ExprRef,
}

impl Strategy {
    pub fn from_spec(spec: StrategySpec) -> Self {
        let mut pool = ExprPool::new();
        let mut expr_refs = Vec::with_capacity(spec.expressions.len());

        // Step 1: push all expressions in order
        for expr_spec in &spec.expressions {
            let expr = match expr_spec {
                ExprSpec::Value(val_spec) => Expr::Value(match val_spec {
                    ValueSpec::Price => Value::Price,
                    ValueSpec::Const { value } => Value::Const(*value),
                    ValueSpec::SMA { window } => {
                        Value::Indicator(IndicatorId::SMA { window: *window })
                    }
                    ValueSpec::EMA { window } => {
                        Value::Indicator(IndicatorId::EMA { window: *window })
                    }
                    ValueSpec::VWMA { window } => {
                        Value::Indicator(IndicatorId::VWMA { window: *window })
                    }
                    ValueSpec::RSI { lookback } => Value::Indicator(IndicatorId::RSI {
                        lookback: *lookback,
                    }),
                    ValueSpec::Change { source, lookback } => {
                        Value::Indicator(IndicatorId::Change {
                            source: source.to_change_source(),
                            lookback: *lookback,
                        })
                    }
                    ValueSpec::ChangePct { source, lookback } => {
                        Value::Indicator(IndicatorId::ChangePct {
                            source: source.to_change_source(),
                            lookback: *lookback,
                        })
                    }
                }),
                ExprSpec::Greater { a, b } => Expr::Greater(ExprRef(*a as u32), ExprRef(*b as u32)),
                ExprSpec::Less { a, b } => Expr::Less(ExprRef(*a as u32), ExprRef(*b as u32)),
                ExprSpec::Equals { a, b } => Expr::Equals(ExprRef(*a as u32), ExprRef(*b as u32)),
                ExprSpec::And { a, b } => Expr::And(ExprRef(*a as u32), ExprRef(*b as u32)),
                ExprSpec::Or { a, b } => Expr::Or(ExprRef(*a as u32), ExprRef(*b as u32)),
                ExprSpec::CrossAbove { a, b } => {
                    Expr::CrossAbove(ExprRef(*a as u32), ExprRef(*b as u32))
                }
                ExprSpec::CrossBelow { a, b } => {
                    Expr::CrossBelow(ExprRef(*a as u32), ExprRef(*b as u32))
                }
                ExprSpec::GreaterByPercent { a, b, threshold } => {
                    Expr::GreaterByPercent(ExprRef(*a as u32), ExprRef(*b as u32), *threshold)
                }
                ExprSpec::LessByPercent { a, b, threshold } => {
                    Expr::LessByPercent(ExprRef(*a as u32), ExprRef(*b as u32), *threshold)
                }
                ExprSpec::WithinPercent { a, b, threshold } => {
                    Expr::WithinPercent(ExprRef(*a as u32), ExprRef(*b as u32), *threshold)
                }
            };
            expr_refs.push(pool.push(expr));
        }

        // Step 2: map entry and exit indices to ExprRef
        let entry_conditions = expr_refs[spec.entry];
        let exit_conditions = expr_refs[spec.exit];

        Strategy {
            expression_pool: pool,
            entry_conditions,
            exit_conditions,
        }
    }
}

#[derive(Debug, Serialize)]
pub struct BacktestResult {
    trades: HashMap<String, Trade>,
    total_profit_or_loss: f64,
}

#[derive(Debug, Serialize)]
pub struct BacktestResponse {
    result: BacktestResult,
    walk_forward_result: Option<BacktestResult>,
    analysis: StrategyAnalysis,
    #[serde(rename = "isScrambled")]
    is_scrambled: bool,
}

#[derive(Debug, Serialize)]
pub struct Trade {
    entry: f64,
    exit: f64,
    pl: f64,
    entry_time: String,
    exit_time: String,
    account_size: f64,
}

#[derive(Debug, Deserialize, Clone)]
pub enum Direction {
    Long,
    Short,
}

#[derive(Debug, Deserialize, Clone)]
pub struct StrategySpec {
    pub symbol: String,
    pub resolution: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub expressions: Vec<ExprSpec>,
    pub entry: usize,
    pub exit: usize,
    pub account_size: f64,
    pub entry_size: f64,
    pub leverage: f64,
    pub direction: Direction,
    pub fee_percentage: f64,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(tag = "type")]
pub enum ExprSpec {
    Value(ValueSpec),

    Greater { a: usize, b: usize },
    Less { a: usize, b: usize },
    Equals { a: usize, b: usize },

    And { a: usize, b: usize },
    Or { a: usize, b: usize },

    CrossAbove { a: usize, b: usize },
    CrossBelow { a: usize, b: usize },

    GreaterByPercent { a: usize, b: usize, threshold: f64 },
    LessByPercent { a: usize, b: usize, threshold: f64 },
    WithinPercent { a: usize, b: usize, threshold: f64 },
}

#[derive(Debug, Deserialize, Clone)]
#[serde(tag = "kind")]
pub enum ChangeSourceSpec {
    Price,
    SMA { window: usize },
    EMA { window: usize },
    VWMA { window: usize },
    RSI { lookback: usize },
}

impl ChangeSourceSpec {
    fn to_change_source(&self) -> ChangeSource {
        match self {
            ChangeSourceSpec::Price => ChangeSource::Price,
            ChangeSourceSpec::SMA { window } => ChangeSource::SMA { window: *window },
            ChangeSourceSpec::EMA { window } => ChangeSource::EMA { window: *window },
            ChangeSourceSpec::VWMA { window } => ChangeSource::VWMA { window: *window },
            ChangeSourceSpec::RSI { lookback } => ChangeSource::RSI {
                lookback: *lookback,
            },
        }
    }
}

#[derive(Debug, Deserialize, Clone)]
#[serde(tag = "kind")]
pub enum ValueSpec {
    Price,
    Const {
        value: f64,
    },
    SMA {
        window: usize,
    },
    EMA {
        window: usize,
    },
    VWMA {
        window: usize,
    },
    RSI {
        lookback: usize,
    },
    Change {
        source: ChangeSourceSpec,
        lookback: usize,
    },
    ChangePct {
        source: ChangeSourceSpec,
        lookback: usize,
    },
}

/// Core performance metrics - always calculated during backtest
#[derive(Debug, Serialize)]
pub struct StrategyPerformance {
    pub profit_factor: f64,
    pub sharpe_ratio: f64,
}

/// Extended statistical analysis - optional, expensive to compute
#[derive(Debug, Serialize)]
pub struct StrategyAnalysis {
    pub performance: StrategyPerformance,
    pub in_sample_mcpt: f64,
    pub walk_forward_mcpt: Option<f64>,
    pub walk_forward_performance: Option<StrategyPerformance>,
    pub walk_forward_mcpt_unavailable_reason: Option<String>,
    pub parameter_sensitivity: HashMap<String, Vec<(f64, f64)>>,
}

fn backtest(
    spec: &StrategySpec,
    prices: &[Price],
) -> Result<(BacktestResult, StrategyPerformance), ApiError> {
    if prices.is_empty() {
        return Err(ApiError::BadRequest);
    }

    let mut account_size = spec.account_size;

    let Strategy {
        expression_pool: pool,
        entry_conditions: entry_expr,
        exit_conditions: exit_expr,
    } = Strategy::from_spec(spec.clone());

    let mut prev_price = prices[0].close.unwrap();
    let prev_volume = prices[0].volume.unwrap();
    let mut position_open = false;
    let mut prev_indicators = IndicatorStore::from_pool(&pool);
    let mut curr_indicators = IndicatorStore::from_pool(&pool);

    curr_indicators.update(prev_price, prev_volume);

    let mut pls = vec![]; //TODO: Do I need this or can I use the trades hashmap?
    let mut entry_price = 0.0;
    let mut entry_time = String::new();
    let mut exit_price;
    let mut trades = HashMap::new();
    let mut trade_i = 0;

    let direction_multiplier = match spec.direction {
        Direction::Long => 1.0,
        Direction::Short => -1.0,
    };

    for p in prices.iter().skip(1) {
        if account_size < 0. {
            break;
        }

        let price = p.close.unwrap();
        let volume = p.volume.unwrap();
        std::mem::swap(&mut prev_indicators, &mut curr_indicators);

        curr_indicators.update(price, volume);

        let ctx = EvalCtx {
            price,
            prev_price,
            indicators: &curr_indicators,
            prev_indicators: &prev_indicators,
        };

        let ready = pool.0.iter().all(|expr| match expr {
            Expr::Value(Value::Indicator(id)) => {
                curr_indicators.value(id).is_some() && prev_indicators.value(id).is_some()
            }
            _ => true,
        });

        if !ready {
            prev_price = price;
            continue;
        }

        if !position_open && pool.eval_bool(entry_expr, &ctx) {
            position_open = true;
            entry_price = price;
            entry_time = p.datetime.format("%Y-%m-%d %H:%M:%S").to_string();
            account_size -= spec.entry_size;
        }

        if position_open && pool.eval_bool(exit_expr, &ctx) {
            position_open = false;
            exit_price = price;
            let fees = spec.fee_percentage * spec.entry_size / 100.; // Divide
            // by 100 as it's sent as 5% == 5.0
            let profit = (((exit_price / entry_price) * spec.entry_size) - spec.entry_size)
                * spec.leverage
                * direction_multiplier
                - fees;
            let exit_time = p.datetime.format("%Y-%m-%d %H:%M:%S").to_string();
            pls.push(profit);
            account_size += spec.entry_size + profit;
            trades.insert(
                format!("TRADE{}", trade_i),
                Trade {
                    entry: entry_price,
                    exit: exit_price,
                    pl: profit,
                    entry_time: entry_time.clone(),
                    exit_time,
                    account_size,
                },
            );
            trade_i += 1;
        }

        prev_price = price;
    }

    let result = BacktestResult {
        trades,
        total_profit_or_loss: pls.iter().sum(),
    };

    let performance = calculate_performance(pls);

    Ok((result, performance))
}

fn calculate_performance(profits_and_losses: Vec<f64>) -> StrategyPerformance {
    let profit_factor = profits_and_losses.iter().filter(|v| **v > 0.0).sum::<f64>()
        / profits_and_losses
            .iter()
            .filter(|v| **v < 0.0)
            .map(|v| v.abs())
            .sum::<f64>();

    let sharpe_ratio = profits_and_losses.clone().mean() / profits_and_losses.std_dev();

    StrategyPerformance {
        profit_factor,
        sharpe_ratio,
    }
}

fn get_permutation(prices: &[Price]) -> Vec<Price> {
    if prices.len() < 2 {
        return prices.to_vec();
    }

    let mut permuted = Vec::with_capacity(prices.len());

    permuted.push(prices[0].clone());

    let mut returns: Vec<f64> = Vec::with_capacity(prices.len() - 1);
    for i in 1..prices.len() {
        if let (Some(prev_close), Some(curr_close)) = (prices[i - 1].close, prices[i].close) {
            let ret = (curr_close - prev_close) / prev_close;
            returns.push(ret);
        }
    }

    let mut rng = rng();
    returns.shuffle(&mut rng);

    let mut current_price = prices[0].close.unwrap();
    for (i, ret) in returns.iter().enumerate() {
        let idx = i + 1;
        let new_price = current_price * (1.0 + ret);

        let mut new_bar = prices[idx].clone();
        new_bar.close = Some(new_price);

        if let Some(original_close) = prices[idx].close {
            let scale_factor = new_price / original_close;
            new_bar.open = prices[idx].open.map(|o| o * scale_factor);
            new_bar.high = prices[idx].high.map(|h| h * scale_factor);
            new_bar.low = prices[idx].low.map(|l| l * scale_factor);
        }

        permuted.push(new_bar);
        current_price = new_price;
    }

    permuted
}

/// Validates if there's sufficient out-of-sample data for walk-forward MCPT
fn validate_walkforward_data(
    end_date: NaiveDateTime,
    max_available_date: NaiveDateTime,
    resolution: &str,
    min_bars_required: usize,
) -> Result<(), String> {
    let bar_duration = match resolution {
        "1d" => Duration::days(1),
        "1w" => Duration::weeks(1),
        "1mo" => Duration::days(30), // Approximate
        "1h" | "60m" => Duration::hours(1),
        "30m" => Duration::minutes(30),
        "15m" => Duration::minutes(15),
        "5m" => Duration::minutes(5),
        "2m" => Duration::minutes(2),
        "1m" => Duration::minutes(1),
        _ => return Err(format!("Unsupported resolution: {}", resolution)),
    };

    let required_duration = bar_duration
        .checked_mul(min_bars_required as i32)
        .ok_or_else(|| "Duration calculation overflow".to_string())?;
    let available_oos_period = max_available_date - end_date;

    if available_oos_period < required_duration {
        let available_bars = available_oos_period.num_seconds() / bar_duration.num_seconds();
        return Err(format!(
            "Insufficient out-of-sample data. Need {} bars after end date, but only {} available.",
            min_bars_required, available_bars
        ));
    }

    Ok(())
}

fn in_sample_monte_carlo_permutation_test(
    n: usize,
    prices: &[Price],
    spec: &StrategySpec,
    strategy_performance: &StrategyPerformance,
) -> Result<f64, ApiError> {
    let mut permutations_better_than_strategy = 0;

    for _ in 0..n {
        let permuted_prices = get_permutation(prices);
        let (_result, performance) = backtest(spec, &permuted_prices)?;

        if performance.profit_factor > strategy_performance.profit_factor {
            permutations_better_than_strategy += 1;
        }
    }

    let p_value = permutations_better_than_strategy as f64 / n as f64;
    Ok(p_value)
}

/// Gets the window/lookback from a ChangeSourceSpec
fn get_source_window(source: &ChangeSourceSpec) -> usize {
    match source {
        ChangeSourceSpec::Price => 0,
        ChangeSourceSpec::SMA { window }
        | ChangeSourceSpec::EMA { window }
        | ChangeSourceSpec::VWMA { window } => *window,
        ChangeSourceSpec::RSI { lookback } => *lookback,
    }
}

/// Finds the maximum indicator window size in the strategy spec
fn get_max_indicator_window(spec: &StrategySpec) -> usize {
    spec.expressions
        .iter()
        .filter_map(|expr| match expr {
            ExprSpec::Value(ValueSpec::SMA { window })
            | ExprSpec::Value(ValueSpec::EMA { window })
            | ExprSpec::Value(ValueSpec::VWMA { window }) => Some(*window),
            ExprSpec::Value(ValueSpec::RSI { lookback }) => Some(*lookback),
            ExprSpec::Value(ValueSpec::Change { source, lookback })
            | ExprSpec::Value(ValueSpec::ChangePct { source, lookback }) => {
                // Need both the source window and the lookback
                Some(get_source_window(source) + *lookback)
            }
            _ => None,
        })
        .max()
        .unwrap_or(0)
}

fn walkforward_monte_carlo_permutation_test(
    n: usize,
    oos_prices: &[Price],
    spec: &StrategySpec,
) -> Result<Option<(f64, BacktestResult, StrategyPerformance)>, ApiError> {
    // Run backtest on OOS data to get the actual OOS performance
    let (result, oos_performance) = backtest(spec, oos_prices)?;

    // Check if there were any trades in the OOS period
    if result.trades.is_empty() {
        info!("Walk-forward MCPT skipped: no trades in out-of-sample period");
        return Ok(None);
    }

    // Check if performance metrics are valid (not NaN or Infinity)
    if !oos_performance.profit_factor.is_finite() || !oos_performance.sharpe_ratio.is_finite() {
        info!(
            "Walk-forward MCPT skipped: invalid performance metrics (no losing or winning trades)"
        );
        return Ok(None);
    }

    // Reuse the existing MCPT function with OOS data and performance
    let p_value = in_sample_monte_carlo_permutation_test(n, oos_prices, spec, &oos_performance)?;
    Ok(Some((p_value, result, oos_performance)))
}

enum ParamKind {
    Window(usize),
    Lookback(usize),
    Constant(f64),
}

impl ParamKind {
    fn test_values(&self) -> Vec<f64> {
        match self {
            ParamKind::Window(v) | ParamKind::Lookback(v) => (v.saturating_sub(10)..=v + 10)
                .step_by(2)
                .filter(|&x| x >= 1)
                .map(|x| x as f64)
                .collect(),
            ParamKind::Constant(v) => {
                if v.abs() < 1.0 {
                    // For small values, use absolute steps
                    (-5..=5).map(|i| v + i as f64 * 0.1).collect()
                } else {
                    // For larger values, use percentage steps (±20% in 10 steps)
                    (0..=10).map(|i| v * (0.8 + 0.04 * i as f64)).collect()
                }
            }
        }
    }

    fn original_value(&self) -> f64 {
        match self {
            ParamKind::Window(v) | ParamKind::Lookback(v) => *v as f64,
            ParamKind::Constant(v) => *v,
        }
    }
}

fn parameter_sensitivity_test(
    prices: &[Price],
    spec: &StrategySpec,
) -> HashMap<String, Vec<(f64, f64)>> {
    let params: Vec<(usize, &str, ParamKind)> = spec
        .expressions
        .iter()
        .enumerate()
        .filter_map(|(idx, expr)| match expr {
            ExprSpec::Value(ValueSpec::SMA { window }) => {
                Some((idx, "SMA", ParamKind::Window(*window)))
            }
            ExprSpec::Value(ValueSpec::EMA { window }) => {
                Some((idx, "EMA", ParamKind::Window(*window)))
            }
            ExprSpec::Value(ValueSpec::VWMA { window }) => {
                Some((idx, "VWMA", ParamKind::Window(*window)))
            }
            ExprSpec::Value(ValueSpec::RSI { lookback }) => {
                Some((idx, "RSI", ParamKind::Lookback(*lookback)))
            }
            ExprSpec::Value(ValueSpec::Change { lookback, .. }) => {
                Some((idx, "Change", ParamKind::Lookback(*lookback)))
            }
            ExprSpec::Value(ValueSpec::ChangePct { lookback, .. }) => {
                Some((idx, "ChangePct", ParamKind::Lookback(*lookback)))
            }
            ExprSpec::Value(ValueSpec::Const { value }) => {
                Some((idx, "Const", ParamKind::Constant(*value)))
            }
            _ => None,
        })
        .collect();

    let mut sensitivity_map = HashMap::new();

    for (idx, name, param) in params {
        let test_values = param.test_values();
        let original = param.original_value();

        let results: Vec<(f64, f64)> = test_values
            .into_iter()
            .filter_map(|test_val| {
                let mut test_spec = spec.clone();

                match &mut test_spec.expressions[idx] {
                    ExprSpec::Value(ValueSpec::SMA { window }) => *window = test_val as usize,
                    ExprSpec::Value(ValueSpec::EMA { window }) => *window = test_val as usize,
                    ExprSpec::Value(ValueSpec::VWMA { window }) => *window = test_val as usize,
                    ExprSpec::Value(ValueSpec::RSI { lookback }) => *lookback = test_val as usize,
                    ExprSpec::Value(ValueSpec::Change { lookback, .. }) => {
                        *lookback = test_val as usize
                    }
                    ExprSpec::Value(ValueSpec::ChangePct { lookback, .. }) => {
                        *lookback = test_val as usize
                    }
                    ExprSpec::Value(ValueSpec::Const { value }) => *value = test_val,
                    _ => return None,
                }

                backtest(&test_spec, prices).ok().and_then(|(_, perf)| {
                    perf.profit_factor
                        .is_finite()
                        .then_some((test_val, perf.profit_factor))
                })
            })
            .collect();

        let key = format!("{}_{}", name, original);
        info!("{} sensitivity: {:?}", key, results);
        sensitivity_map.insert(key, results);
    }

    sensitivity_map
}

async fn backtest_endpoint(
    State(pool): State<Pool>,
    headers: HeaderMap,
    Json(spec): Json<StrategySpec>,
) -> Result<ApiResponse<BacktestResponse>, ApiError> {
    // Check if user is on free tier
    let is_scrambled = is_free_tier(&pool, &headers).await;

    let start = Instant::now();
    let start_date = spec.start_date.as_ref().and_then(|s| {
        NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .ok()
            .map(|d| d.and_hms_opt(0, 0, 0).unwrap())
    });

    let end_date_naive = spec.end_date.as_ref().and_then(|s| {
        NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .ok()
            .map(|d| d.and_hms_opt(23, 59, 59).unwrap())
    });
    let prices = get_prices_for_symbol(
        &pool,
        &spec.symbol,
        &spec.resolution,
        start_date,
        end_date_naive,
    )
    .await
    .map_err(|_e| ApiError::InternalServerError)?;

    // Scramble prices if user is on free tier
    let prices = if is_scrambled {
        scramble_prices(&prices)
    } else {
        prices
    };

    let (result, performance) = backtest(&spec, &prices)?;

    let in_sample_mcpt =
        in_sample_monte_carlo_permutation_test(1000, &prices, &spec, &performance)?;
    info!("In-sample MCPT p-value: {:.4}", in_sample_mcpt);

    let parameter_sensitivity = parameter_sensitivity_test(&prices, &spec);

    // Validate walk-forward MCPT availability
    let walk_forward_data = if let Some(end_dt) = end_date_naive {
        // Get the maximum available date for this symbol/resolution
        if let Some(date_range) = get_date_range(&pool, &spec.symbol, &spec.resolution)
            .await
            .map_err(|_e| ApiError::InternalServerError)?
        {
            if let Ok(max_available_date) = NaiveDate::parse_from_str(&date_range.max, "%Y-%m-%d") {
                let max_available_datetime = max_available_date.and_hms_opt(23, 59, 59).unwrap();

                // Validate if there's enough OOS data (require 100 bars minimum)
                match validate_walkforward_data(
                    end_dt,
                    max_available_datetime,
                    &spec.resolution,
                    100,
                ) {
                    Ok(_) => {
                        // Validation passed - fetch OOS prices and run walk-forward MCPT
                        // We need to fetch warmup bars before the OOS period to allow indicators to initialize
                        let max_window = get_max_indicator_window(&spec);

                        // Calculate warmup period based on resolution
                        let bar_duration = match spec.resolution.as_str() {
                            "1d" => Duration::days(1),
                            "1w" => Duration::weeks(1),
                            "1mo" => Duration::days(30),
                            "1h" | "60m" => Duration::hours(1),
                            "30m" => Duration::minutes(30),
                            "15m" => Duration::minutes(15),
                            "5m" => Duration::minutes(5),
                            "2m" => Duration::minutes(2),
                            "1m" => Duration::minutes(1),
                            _ => Duration::days(1), // Default fallback
                        };

                        let warmup_duration = bar_duration
                            .checked_mul((max_window + 10) as i32) // +10 extra bars for safety
                            .unwrap_or(Duration::days(1));

                        // OOS starts at 00:00:00 the day after end_date (which is at 23:59:59)
                        let oos_start = end_dt + Duration::seconds(1);

                        // Fetch prices starting from before OOS period to allow warmup
                        let fetch_start = oos_start - warmup_duration;
                        let oos_prices = get_prices_for_symbol(
                            &pool,
                            &spec.symbol,
                            &spec.resolution,
                            Some(fetch_start),
                            Some(max_available_datetime),
                        )
                        .await
                        .map_err(|_e| ApiError::InternalServerError)?;

                        info!(
                            "Walk-forward MCPT: fetching {} warmup bars (from {} to {}, OOS starts at {})",
                            max_window,
                            fetch_start.format("%Y-%m-%d %H:%M"),
                            max_available_datetime.format("%Y-%m-%d %H:%M"),
                            oos_start.format("%Y-%m-%d %H:%M")
                        );

                        if oos_prices.is_empty() {
                            info!("Walk-forward MCPT skipped: no OOS prices found");
                            (
                                None,
                                None,
                                Some("No out-of-sample prices available".to_string()),
                            )
                        } else {
                            match walkforward_monte_carlo_permutation_test(1000, &oos_prices, &spec)
                            {
                                Ok(Some((p_value, oos_result, oos_perf))) => {
                                    info!("Walk-forward MCPT p-value: {:.4}", p_value);
                                    (Some(p_value), Some((oos_result, oos_perf)), None)
                                }
                                Ok(None) => {
                                    info!("Walk-forward MCPT skipped: no trades in OOS period");
                                    (
                                        None,
                                        None,
                                        Some(
                                            "No trades occurred in out-of-sample period"
                                                .to_string(),
                                        ),
                                    )
                                }
                                Err(e) => {
                                    info!("Walk-forward MCPT failed: {:?}", e);
                                    (
                                        None,
                                        None,
                                        Some("Walk-forward MCPT computation failed".to_string()),
                                    )
                                }
                            }
                        }
                    }
                    Err(reason) => {
                        info!("Walk-forward MCPT unavailable: {}", reason);
                        (None, None, Some(reason))
                    }
                }
            } else {
                (
                    None,
                    None,
                    Some("Could not parse maximum available date".to_string()),
                )
            }
        } else {
            (
                None,
                None,
                Some("Could not fetch date range for symbol/resolution".to_string()),
            )
        }
    } else {
        (None, None, Some("No end date specified".to_string()))
    };

    // Destructure walk-forward data
    let (walk_forward_mcpt, walk_forward_oos_data, walk_forward_mcpt_unavailable_reason) =
        walk_forward_data;
    let (walk_forward_result, walk_forward_performance) =
        if let Some((res, perf)) = walk_forward_oos_data {
            (Some(res), Some(perf))
        } else {
            (None, None)
        };

    let analysis = StrategyAnalysis {
        performance,
        in_sample_mcpt,
        walk_forward_mcpt,
        walk_forward_performance,
        walk_forward_mcpt_unavailable_reason,
        parameter_sensitivity,
    };

    let elapsed = start.elapsed();
    info!("Full backtest analysis took {:?}", elapsed);
    info!(
        "Analysis: profit_factor={:.3}, sharpe={:.3}, p={:.4}",
        analysis.performance.profit_factor,
        analysis.performance.sharpe_ratio,
        analysis.in_sample_mcpt
    );

    Ok(ApiResponse::JsonData(BacktestResponse {
        result,
        walk_forward_result,
        analysis,
        is_scrambled,
    }))
}

pub fn backtest_router() -> Router<Pool> {
    Router::new().route("/backtest", post(backtest_endpoint))
}
