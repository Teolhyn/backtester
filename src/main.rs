mod indicators;

#[derive(Debug)]
struct ExprPool(Vec<Expr>);

#[derive(Debug, Clone, Copy)]
pub struct ExprRef(u32);

#[derive(Debug)]
pub enum Value {
    Price,
    Indicator(indicators::IndicatorId),
    Const(f64),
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
}

impl ExprPool {
    fn new() -> Self {
        Self(Vec::new())
    }

    fn push(&mut self, expr: Expr) -> ExprRef {
        let id = self.0.len() as u32;
        self.0.push(expr);
        ExprRef(id)
    }

    fn get(&self, r: ExprRef) -> &Expr {
        &self.0[r.0 as usize]
    }

    fn eval_value(&self, r: ExprRef, ctx: &EvalCtx) -> f64 {
        match self.get(r) {
            Expr::Value(Value::Price) => ctx.price,
            Expr::Value(Value::Const(v)) => *v,
            Expr::Value(Value::Indicator(id)) => {
                ctx.indicators.value(id).expect("indicator not ready")
            }
            _ => panic!("not a value expression"),
        }
    }

    fn eval_value_prev(&self, r: ExprRef, ctx: &EvalCtx) -> f64 {
        match self.get(r) {
            Expr::Value(Value::Indicator(id)) => {
                ctx.prev_indicators.value(id).expect("indicator not ready")
            }
            Expr::Value(Value::Price) => ctx.prev_price,
            _ => self.eval_value(r, ctx),
        }
    }

    fn eval_bool(&self, r: ExprRef, ctx: &EvalCtx) -> bool {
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

            _ => panic!("not a boolean expression"),
        }
    }
}

#[derive(Debug)]
struct EvalCtx<'a> {
    price: f64,
    prev_price: f64,
    pub indicators: &'a indicators::IndicatorStore,
    pub prev_indicators: &'a indicators::IndicatorStore,
}

fn build_strategy() -> (ExprPool, ExprRef, ExprRef) {
    let mut pool = ExprPool::new();

    let sma20 = pool.push(Expr::Value(Value::Indicator(
        indicators::IndicatorId::SMA { window: 20 },
    )));

    let sma50 = pool.push(Expr::Value(Value::Indicator(
        indicators::IndicatorId::SMA { window: 50 },
    )));

    let entry = pool.push(Expr::CrossBelow(sma20, sma50));

    let price = pool.push(Expr::Value(Value::Price));
    let exit_level = pool.push(Expr::Value(Value::Const(101.0)));

    let exit = pool.push(Expr::Less(price, exit_level));

    (pool, entry, exit)
}

fn main() {
    let mut prices = (90..=150).map(|p| p as f64).collect::<Vec<_>>();
    let last_price = *prices.last().unwrap();
    prices.extend((1..=50).map(|i| last_price - i as f64));

    let (pool, entry_expr, exit_expr) = build_strategy();

    let mut prev_price = prices[0];
    let mut position_open = false;
    let mut prev_indicators = indicators::IndicatorStore::from_pool(&pool);
    let mut curr_indicators = indicators::IndicatorStore::from_pool(&pool);

    curr_indicators.update(prev_price);

    for &price in prices.iter().skip(1) {
        // Step 0: swap prev and curr
        std::mem::swap(&mut prev_indicators, &mut curr_indicators);

        // Step 1: update curr indicators with new price
        curr_indicators.update(price);

        // Step 2: build context
        let ctx = EvalCtx {
            price,
            prev_price,
            indicators: &curr_indicators,
            prev_indicators: &prev_indicators,
        };

        // Step 3: check readiness
        let ready = pool.0.iter().all(|expr| match expr {
            Expr::Value(Value::Indicator(id)) => {
                curr_indicators.value(id).is_some() && prev_indicators.value(id).is_some()
            }
            _ => true,
        });

        println!(
            "price={}, prev_price={}, SMA20={:?}, SMA50={:?}, ready={}",
            price,
            prev_price,
            curr_indicators.value(&indicators::IndicatorId::SMA { window: 20 }),
            curr_indicators.value(&indicators::IndicatorId::SMA { window: 50 }),
            ready
        );

        if !ready {
            prev_price = price;
            continue;
        }

        if !position_open && pool.eval_bool(entry_expr, &ctx) {
            println!("BUY at {}", price);
            position_open = true;
        }

        if position_open && pool.eval_bool(exit_expr, &ctx) {
            println!("SELL at {}", price);
            position_open = false;
        }

        prev_price = price;
    }
}
