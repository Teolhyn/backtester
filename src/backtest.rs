use std::collections::HashMap;

use crate::expr::{EvalCtx, Expr, ExprPool, ExprRef, Value};
use crate::indicators::{IndicatorId, IndicatorStore};
use crate::price;

use axum::{
    Json, Router,
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::get,
};
use serde::Serialize;

enum ApiResponse<T>
where
    T: Serialize,
{
    OK,
    Created,
    JsonData(T),
}

enum ApiError {
    BadRequest,
    Forbidden,
    Unauthorized,
    InternalServerError,
}

impl<T> IntoResponse for ApiResponse<T>
where
    T: Serialize,
{
    fn into_response(self) -> Response {
        match self {
            Self::OK => (StatusCode::OK).into_response(),
            Self::Created => (StatusCode::CREATED).into_response(),
            Self::JsonData(data) => (StatusCode::OK, Json(data)).into_response(),
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            ApiError::BadRequest => StatusCode::BAD_REQUEST.into_response(),
            ApiError::Unauthorized => StatusCode::UNAUTHORIZED.into_response(),
            ApiError::Forbidden => StatusCode::FORBIDDEN.into_response(),
            ApiError::InternalServerError => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
        }
    }
}

#[derive(Debug)]
pub struct Strategy {
    expression_pool: ExprPool,
    entry_conditions: ExprRef,
    exit_conditions: ExprRef,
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
    Router::new().route("/backtest", get(backtest))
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

async fn backtest() -> Result<ApiResponse<BacktestResult>, ApiError> {
    let prices = price::get_prices();

    let Strategy {
        expression_pool: pool,
        entry_conditions: entry_expr,
        exit_conditions: exit_expr,
    } = build_strategy();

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
