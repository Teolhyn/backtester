use crate::indicators::utils::{IndicatorId, IndicatorStore};

#[derive(Debug)]
pub struct ExprPool(pub Vec<Expr>);

#[derive(Debug, Clone, Copy)]
pub struct ExprRef(pub u32);

#[derive(Debug, Clone, Copy)]
pub struct PositionContext {
    pub entry_price: f64,
    pub direction_multiplier: f64,
    pub leverage: f64,
    pub entry_size: f64,
    pub fee_percentage: f64,
}

#[derive(Debug)]
pub struct EvalCtx<'a> {
    pub price: f64,
    pub prev_price: f64,
    pub indicators: &'a IndicatorStore,
    pub prev_indicators: &'a IndicatorStore,
    pub position: Option<PositionContext>,
}

#[derive(Debug)]
pub enum Value {
    Price,
    Indicator(IndicatorId),
    Const(f64),
    UnrealizedPL,
    UnrealizedPLPct,
}

#[derive(Debug)]
pub enum Expr {
    Value(Value),

    Greater(ExprRef, ExprRef),
    Less(ExprRef, ExprRef),
    Equals(ExprRef, ExprRef),

    And(ExprRef, ExprRef),
    Or(ExprRef, ExprRef),

    CrossAbove(ExprRef, ExprRef),
    CrossBelow(ExprRef, ExprRef),

    GreaterByPercent(ExprRef, ExprRef, f64),
    LessByPercent(ExprRef, ExprRef, f64),
    WithinPercent(ExprRef, ExprRef, f64),
}

impl Default for ExprPool {
    fn default() -> Self {
        ExprPool::new()
    }
}

impl ExprPool {
    pub fn new() -> Self {
        Self(Vec::new())
    }

    pub fn push(&mut self, expr: Expr) -> ExprRef {
        let id = self.0.len() as u32;
        self.0.push(expr);
        ExprRef(id)
    }

    pub fn get(&self, r: ExprRef) -> &Expr {
        &self.0[r.0 as usize]
    }

    pub fn eval_value(&self, r: ExprRef, ctx: &EvalCtx) -> f64 {
        match self.get(r) {
            Expr::Value(Value::Price) => ctx.price,
            Expr::Value(Value::Const(v)) => *v,
            Expr::Value(Value::Indicator(id)) => {
                ctx.indicators.value(id).expect("indicator not ready")
            }
            Expr::Value(Value::UnrealizedPL) => {
                if let Some(pos) = &ctx.position {
                    let fees = pos.fee_percentage * pos.entry_size / 100.0;
                    (((ctx.price / pos.entry_price) * pos.entry_size - pos.entry_size)
                        * pos.leverage
                        * pos.direction_multiplier)
                        - fees
                } else {
                    0.0
                }
            }
            Expr::Value(Value::UnrealizedPLPct) => {
                if let Some(pos) = &ctx.position {
                    (ctx.price / pos.entry_price - 1.0) * 100.0 * pos.leverage * pos.direction_multiplier
                } else {
                    0.0
                }
            }
            _ => panic!("not a value expression"),
        }
    }

    pub fn eval_value_prev(&self, r: ExprRef, ctx: &EvalCtx) -> f64 {
        match self.get(r) {
            Expr::Value(Value::Indicator(id)) => {
                ctx.prev_indicators.value(id).expect("indicator not ready")
            }
            Expr::Value(Value::Price) => ctx.prev_price,
            Expr::Value(Value::UnrealizedPL) | Expr::Value(Value::UnrealizedPLPct) => {
                // For prev value, we use prev_price in the calculation
                self.eval_value(r, ctx) // Position context doesn't have prev state, use current
            }
            _ => self.eval_value(r, ctx),
        }
    }

    pub fn eval_bool(&self, r: ExprRef, ctx: &EvalCtx) -> bool {
        match self.get(r) {
            Expr::Greater(a, b) => self.eval_value(*a, ctx) > self.eval_value(*b, ctx),
            Expr::Less(a, b) => self.eval_value(*a, ctx) < self.eval_value(*b, ctx),
            Expr::Equals(a, b) => self.eval_value(*a, ctx) == self.eval_value(*b, ctx),

            Expr::And(a, b) => self.eval_bool(*a, ctx) && self.eval_bool(*b, ctx),
            Expr::Or(a, b) => self.eval_bool(*a, ctx) || self.eval_bool(*b, ctx),

            Expr::CrossAbove(a, b) => {
                let prev_a = self.eval_value_prev(*a, ctx);
                let prev_b = self.eval_value_prev(*b, ctx);
                let now_a = self.eval_value(*a, ctx);
                let now_b = self.eval_value(*b, ctx);

                prev_a <= prev_b && now_a > now_b
            }

            Expr::CrossBelow(a, b) => {
                let prev_a = self.eval_value_prev(*a, ctx);
                let prev_b = self.eval_value_prev(*b, ctx);
                let now_a = self.eval_value(*a, ctx);
                let now_b = self.eval_value(*b, ctx);

                prev_a >= prev_b && now_a < now_b
            }

            Expr::GreaterByPercent(a, b, threshold) => {
                let left = self.eval_value(*a, ctx);
                let right = self.eval_value(*b, ctx);
                if right == 0.0 {
                    return false;
                }
                ((left - right) / right.abs()) * 100.0 >= *threshold
            }

            Expr::LessByPercent(a, b, threshold) => {
                let left = self.eval_value(*a, ctx);
                let right = self.eval_value(*b, ctx);
                if right == 0.0 {
                    return false;
                }
                ((left - right) / right.abs()) * 100.0 <= -(*threshold)
            }

            Expr::WithinPercent(a, b, threshold) => {
                let left = self.eval_value(*a, ctx);
                let right = self.eval_value(*b, ctx);
                if right == 0.0 {
                    return left == 0.0;
                }
                (((left - right) / right.abs()) * 100.0).abs() <= *threshold
            }

            _ => panic!("not a boolean expression"),
        }
    }
}
