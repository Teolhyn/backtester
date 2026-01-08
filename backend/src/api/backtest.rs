use log::{info, warn};
use rand::seq::SliceRandom;
use rand::thread_rng;
use statrs::statistics::Statistics;
use std::collections::HashMap;
use std::time::{Duration, Instant};

use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::get_prices_for_symbol;
use crate::expr::{EvalCtx, Expr, ExprPool, ExprRef, Value};
use crate::indicators::{IndicatorId, IndicatorStore};
use crate::models::Price;

use axum::{Json, Router, routing::post};
use chrono::NaiveDate;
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
    analysis: StrategyAnalysis,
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
}

#[derive(Debug, Deserialize, Clone)]
#[serde(tag = "kind")]
pub enum ValueSpec {
    Price,
    Const { value: f64 },
    SMA { window: usize },
    EMA { window: usize },
    VWMA { window: usize },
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
    pub parameter_sensitivity: HashMap<String, Vec<(usize, f64)>>,
}

fn backtest(
    spec: &StrategySpec,
    prices: &[Price],
) -> Result<(BacktestResult, StrategyPerformance), ApiError> {
    if prices.is_empty() {
        return Err(ApiError::BadRequest);
    }

    let mut account_size = spec.account_size;
    let entry_size = spec.entry_size;
    let leverage = spec.leverage;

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
        if account_size < entry_size {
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
            account_size -= entry_size;
        }

        if position_open && pool.eval_bool(exit_expr, &ctx) {
            position_open = false;
            exit_price = price;
            let profit = (((exit_price / entry_price) * entry_size) - entry_size)
                * leverage
                * direction_multiplier;
            let exit_time = p.datetime.format("%Y-%m-%d %H:%M:%S").to_string();
            pls.push(profit);
            account_size += entry_size + profit;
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

    // info!("Profit factor: {:?}", performance.profit_factor);
    // info!("Sharpe ratio: {:?}", performance.sharpe_ratio);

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

    let mut rng = thread_rng();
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

fn walkforward_monte_carlo_permutation_test() {
    todo!()
}

fn parameter_sensitivity_test(
    prices: &[Price],
    spec: &StrategySpec,
) -> HashMap<String, Vec<(usize, f64)>> {
    let windows: Vec<_> = spec
        .expressions
        .iter()
        .enumerate()
        .filter_map(|(idx, expr)| match expr {
            ExprSpec::Value(ValueSpec::SMA { window }) => Some((idx, "SMA", *window)),
            ExprSpec::Value(ValueSpec::EMA { window }) => Some((idx, "EMA", *window)),
            ExprSpec::Value(ValueSpec::VWMA { window }) => Some((idx, "VWMA", *window)),
            _ => None,
        })
        .collect();

    let mut sensitivity_map = HashMap::new();

    for (idx, indicator_type, original_window) in windows {
        let range = (original_window.saturating_sub(10)..=original_window + 10).step_by(2);

        let results: Vec<(usize, f64)> = range
            .filter_map(|test_window| {
                if test_window < 1 {
                    return None;
                }

                let mut test_spec = spec.clone();
                match &mut test_spec.expressions[idx] {
                    ExprSpec::Value(ValueSpec::SMA { window })
                    | ExprSpec::Value(ValueSpec::EMA { window })
                    | ExprSpec::Value(ValueSpec::VWMA { window }) => *window = test_window,
                    _ => unreachable!(),
                }

                backtest(&test_spec, prices)
                    .ok()
                    .map(|(_, perf)| (test_window, perf.profit_factor))
            })
            .collect();

        let key = format!("{}_{}", indicator_type, original_window);
        info!("{} sensitivity: {:?}", key, results);
        sensitivity_map.insert(key, results);
    }

    sensitivity_map
}

async fn backtest_endpoint(
    Json(spec): Json<StrategySpec>,
) -> Result<ApiResponse<BacktestResponse>, ApiError> {
    let start = Instant::now();
    let start_date = spec.start_date.as_ref().and_then(|s| {
        NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .ok()
            .map(|d| d.and_hms_opt(0, 0, 0).unwrap())
    });

    let end_date = spec.end_date.as_ref().and_then(|s| {
        NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .ok()
            .map(|d| d.and_hms_opt(23, 59, 59).unwrap())
    });
    let prices = get_prices_for_symbol(&spec.symbol, &spec.resolution, start_date, end_date);

    let (result, performance) = backtest(&spec, &prices)?;

    let in_sample_mcpt =
        in_sample_monte_carlo_permutation_test(1000, &prices, &spec, &performance)?;
    info!("In-sample MCPT p-value: {:.4}", in_sample_mcpt);

    let parameter_sensitivity = parameter_sensitivity_test(&prices, &spec);

    let analysis = StrategyAnalysis {
        performance,
        in_sample_mcpt,
        walk_forward_mcpt: None,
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

    Ok(ApiResponse::JsonData(BacktestResponse { result, analysis }))
}

pub fn backtest_router() -> Router {
    Router::new().route("/backtest", post(backtest_endpoint))
}
