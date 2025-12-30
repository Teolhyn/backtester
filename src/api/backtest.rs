use std::collections::HashMap;

use crate::api::types::{ApiError, ApiResponse};
use crate::expr::{EvalCtx, Expr, ExprPool, ExprRef, Value};
use crate::indicators::{IndicatorId, IndicatorStore};
use crate::price;

use axum::{Json, Router, routing::post};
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

fn build_strategy() -> Strategy {
    let mut pool = ExprPool::new();

    let ema20 = pool.push(Expr::Value(Value::Indicator(IndicatorId::EMA {
        window: 20,
    })));

    let sma50 = pool.push(Expr::Value(Value::Indicator(IndicatorId::SMA {
        window: 50,
    })));

    let entry = pool.push(Expr::CrossAbove(ema20, sma50));

    let exit = pool.push(Expr::CrossBelow(ema20, sma50));

    Strategy {
        expression_pool: pool,
        entry_conditions: entry,
        exit_conditions: exit,
    }
}

pub fn backtest_router() -> Router {
    Router::new().route("/backtest", post(backtest))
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
}

#[derive(Debug, Deserialize)]
pub struct StrategySpec {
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
    let prices = price::get_prices();

    let Strategy {
        expression_pool: pool,
        entry_conditions: entry_expr,
        exit_conditions: exit_expr,
    } = Strategy::from_spec(spec);

    let mut prev_price = prices[0];
    let mut position_open = false;
    let mut prev_indicators = IndicatorStore::from_pool(&pool);
    let mut curr_indicators = IndicatorStore::from_pool(&pool);

    curr_indicators.update(prev_price);

    let mut pls = vec![];
    let mut buy_in = 0.0;
    let mut sell_out;
    let mut trades = HashMap::new();
    let mut trade_i = 0;

    for &price in prices.iter().skip(1) {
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
        }

        if position_open && pool.eval_bool(exit_expr, &ctx) {
            position_open = false;
            sell_out = price;
            pls.push(sell_out - buy_in);
            trades.insert(
                format!("TRADE{}", trade_i),
                Trade {
                    entry: buy_in,
                    exit: sell_out,
                    pl: sell_out - buy_in,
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
    Ok(ApiResponse::JsonData(result))
}
