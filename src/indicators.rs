use crate::{Expr, ExprPool, Value};
use std::collections::{HashMap, VecDeque};

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum IndicatorId {
    SMA { window: usize },
}

#[derive(Debug, Clone)]
pub struct Sma {
    window: usize,
    values: VecDeque<f64>,
    sum: f64,
}

impl Sma {
    pub fn new(window: usize) -> Self {
        Self {
            window,
            values: VecDeque::new(),
            sum: 0.0,
        }
    }

    pub fn update(&mut self, price: f64) {
        self.values.push_back(price);
        self.sum += price;

        if self.values.len() > self.window {
            if let Some(v) = self.values.pop_front() {
                self.sum -= v;
            }
        }
    }

    pub fn value(&self) -> Option<f64> {
        if self.values.len() == self.window {
            Some(self.sum / self.window as f64)
        } else {
            None
        }
    }
}

#[derive(Debug, Clone)]
pub struct IndicatorStore {
    smas: HashMap<IndicatorId, Sma>,
}

impl IndicatorStore {
    pub fn from_pool(pool: &ExprPool) -> Self {
        let mut smas = HashMap::new();

        for expr in &pool.0 {
            if let Expr::Value(Value::Indicator(id)) = expr {
                match id {
                    IndicatorId::SMA { window } => {
                        smas.entry(id.clone()).or_insert_with(|| Sma::new(*window));
                    }
                }
            }
        }

        Self { smas }
    }

    pub fn update(&mut self, price: f64) {
        for sma in self.smas.values_mut() {
            sma.update(price);
        }
    }

    pub fn value(&self, id: &IndicatorId) -> Option<f64> {
        match id {
            IndicatorId::SMA { .. } => self.smas.get(id).and_then(|s| s.value()),
        }
    }
}
