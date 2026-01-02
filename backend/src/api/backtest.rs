use log::{info, warn};
use std::collections::HashMap;
use std::time::{Duration, Instant};

use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::{get_prices_for_symbol, get_available_symbols, get_available_resolutions, get_date_range};
use crate::expr::{EvalCtx, Expr, ExprPool, ExprRef, Value};
use crate::indicators::{IndicatorId, IndicatorStore};

use axum::{extract::Query, Json, Router, routing::{get, post}};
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

pub fn backtest_router() -> Router {
    Router::new()
        .route("/backtest", post(backtest))
        .route("/symbols", get(get_symbols))
        .route("/resolutions", get(get_resolutions))
        .route("/date-range", get(get_date_range_endpoint))
}

async fn get_symbols() -> Result<ApiResponse<Vec<String>>, ApiError> {
    let symbols = get_available_symbols();
    Ok(ApiResponse::JsonData(symbols))
}

#[derive(Debug, Deserialize)]
struct ResolutionsQuery {
    symbol: String,
}

async fn get_resolutions(Query(params): Query<ResolutionsQuery>) -> Result<ApiResponse<Vec<String>>, ApiError> {
    let resolutions = get_available_resolutions(&params.symbol);
    Ok(ApiResponse::JsonData(resolutions))
}

#[derive(Debug, Deserialize)]
struct DateRangeQuery {
    symbol: String,
    resolution: String,
}

async fn get_date_range_endpoint(Query(params): Query<DateRangeQuery>) -> Result<ApiResponse<crate::api::util::DateRange>, ApiError> {
    match get_date_range(&params.symbol, &params.resolution) {
        Some(range) => Ok(ApiResponse::JsonData(range)),
        None => Err(ApiError::BadRequest),
    }
}

#[derive(Debug, Serialize)]
pub struct BacktestResult {
    trades: HashMap<String, Trade>,
    total_profit_or_loss: f64,
}

#[derive(Debug, Serialize)]
pub struct Trade {
    entry: f64,
    exit: f64,
    pl: f64,
    entry_time: String,
    exit_time: String,
}

#[derive(Debug, Deserialize)]
pub struct StrategySpec {
    pub symbol: String,
    pub resolution: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub expressions: Vec<ExprSpec>,
    pub entry: usize,
    pub exit: usize,
}

#[derive(Debug, Deserialize)]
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

#[derive(Debug, Deserialize)]
#[serde(tag = "kind")]
pub enum ValueSpec {
    Price,
    Const { value: f64 },
    SMA { window: usize },
    EMA { window: usize },
}

async fn backtest(Json(spec): Json<StrategySpec>) -> Result<ApiResponse<BacktestResult>, ApiError> {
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

    if prices.is_empty() {
        return Err(ApiError::BadRequest);
    }

    let start = Instant::now();

    let Strategy {
        expression_pool: pool,
        entry_conditions: entry_expr,
        exit_conditions: exit_expr,
    } = Strategy::from_spec(spec);

    let mut prev_price = prices[0].close.unwrap();
    let mut position_open = false;
    let mut prev_indicators = IndicatorStore::from_pool(&pool);
    let mut curr_indicators = IndicatorStore::from_pool(&pool);

    curr_indicators.update(prev_price);

    let mut pls = vec![];
    let mut buy_in = 0.0;
    let mut buy_in_time = String::new();
    let mut sell_out;
    let mut trades = HashMap::new();
    let mut trade_i = 0;

    for p in prices.iter().skip(1) {
        let price = p.close.unwrap();
        std::mem::swap(&mut prev_indicators, &mut curr_indicators);

        curr_indicators.update(price);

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
            buy_in = price;
            buy_in_time = p.datetime.format("%Y-%m-%d %H:%M:%S").to_string();
        }

        if position_open && pool.eval_bool(exit_expr, &ctx) {
            position_open = false;
            sell_out = price;
            let sell_out_time = p.datetime.format("%Y-%m-%d %H:%M:%S").to_string();
            pls.push(sell_out - buy_in);
            trades.insert(
                format!("TRADE{}", trade_i),
                Trade {
                    entry: buy_in,
                    exit: sell_out,
                    pl: sell_out - buy_in,
                    entry_time: buy_in_time.clone(),
                    exit_time: sell_out_time,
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
    let elapsed = start.elapsed();
    if elapsed > Duration::from_millis(20) {
        warn!("Backtest simulation took longer than usual {:?}", elapsed);
    } else {
        info!("Backtest simulation took {:?}", elapsed);
    }
    Ok(ApiResponse::JsonData(result))
}
