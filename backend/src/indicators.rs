use crate::expr::{Expr, ExprPool, Value};
use std::{
    collections::{HashMap, VecDeque},
    iter::zip,
};

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum IndicatorId {
    SMA { window: usize },
    EMA { window: usize },
    VWMA { window: usize },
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

        if self.values.len() > self.window
            && let Some(v) = self.values.pop_front()
        {
            self.sum -= v;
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
pub struct Ema {
    alpha: f64,
    value: Option<f64>,
}

impl Ema {
    pub fn new(window: usize) -> Self {
        let alpha = 2.0 / (window as f64 + 1.0);
        Self { alpha, value: None }
    }

    pub fn update(&mut self, price: f64) {
        self.value = Some(match self.value {
            None => price,
            Some(prev) => self.alpha * price + (1.0 - self.alpha) * prev,
        });
    }

    pub fn value(&self) -> Option<f64> {
        self.value
    }
}

#[derive(Debug, Clone)]
pub struct Vwma {
    window: usize,
    prices: VecDeque<f64>,
    volumes: VecDeque<f64>,
}

impl Vwma {
    pub fn new(window: usize) -> Self {
        Self {
            window,
            prices: VecDeque::new(),
            volumes: VecDeque::new(),
        }
    }

    pub fn update(&mut self, price: f64, volume: f64) {
        self.prices.push_back(price);
        self.volumes.push_back(volume);

        if self.prices.len() > self.window {
            self.prices.pop_front();
            self.volumes.pop_front();
        }
    }

    pub fn value(&self) -> Option<f64> {
        if self.prices.len() == self.window {
            let weighted_sum: f64 = zip(self.prices.clone(), self.volumes.clone())
                .map(|(a, b)| a * b)
                .sum();
            Some(weighted_sum / self.volumes.iter().sum::<f64>())
        } else {
            None
        }
    }
}

#[derive(Debug, Clone)]
pub struct IndicatorStore {
    smas: HashMap<IndicatorId, Sma>,
    emas: HashMap<IndicatorId, Ema>,
    vwmas: HashMap<IndicatorId, Vwma>,
}

impl IndicatorStore {
    pub fn from_pool(pool: &ExprPool) -> Self {
        let mut smas = HashMap::new();
        let mut emas = HashMap::new();
        let mut vwmas = HashMap::new();

        for expr in &pool.0 {
            if let Expr::Value(Value::Indicator(id)) = expr {
                match id {
                    IndicatorId::SMA { window } => {
                        smas.entry(id.clone()).or_insert_with(|| Sma::new(*window));
                    }
                    IndicatorId::EMA { window } => {
                        emas.entry(id.clone()).or_insert_with(|| Ema::new(*window));
                    }
                    IndicatorId::VWMA { window } => {
                        vwmas
                            .entry(id.clone())
                            .or_insert_with(|| Vwma::new(*window));
                    }
                }
            }
        }

        Self { smas, emas, vwmas }
    }

    pub fn update(&mut self, price: f64, volume: i64) {
        for sma in self.smas.values_mut() {
            sma.update(price);
        }
        for ema in self.emas.values_mut() {
            ema.update(price);
        }
        for vwma in self.vwmas.values_mut() {
            vwma.update(price, volume as f64);
        }
    }

    pub fn value(&self, id: &IndicatorId) -> Option<f64> {
        match id {
            IndicatorId::SMA { .. } => self.smas.get(id).and_then(|s| s.value()),
            IndicatorId::EMA { .. } => self.emas.get(id).and_then(|s| s.value()),
            IndicatorId::VWMA { .. } => self.vwmas.get(id).and_then(|s| s.value()),
        }
    }
}
