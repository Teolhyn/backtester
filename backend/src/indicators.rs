use crate::expr::{Expr, ExprPool, Value};
use std::{
    collections::{HashMap, VecDeque},
    iter::zip,
};

/// Source value for Change/ChangePct indicators
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum ChangeSource {
    Price,
    SMA { window: usize },
    EMA { window: usize },
    VWMA { window: usize },
    RSI { lookback: usize },
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum IndicatorId {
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
    StochasticOscillator,
    Change {
        source: ChangeSource,
        lookback: usize,
    },
    ChangePct {
        source: ChangeSource,
        lookback: usize,
    },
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
pub struct Rsi {
    lookback: usize,
    prev_price: Option<f64>,
    avg_gain: Option<f64>,
    avg_loss: Option<f64>,
    changes: VecDeque<f64>,
}

impl Rsi {
    pub fn new(lookback: usize) -> Self {
        Self {
            lookback,
            prev_price: None,
            avg_gain: None,
            avg_loss: None,
            changes: VecDeque::new(),
        }
    }

    pub fn update(&mut self, price: f64) {
        if let Some(prev) = self.prev_price {
            let change = price - prev;

            if self.avg_gain.is_none() {
                self.changes.push_back(change);

                if self.changes.len() == self.lookback {
                    let (gains, losses) = self.changes.iter().fold((0.0, 0.0), |(g, l), &c| {
                        if c > 0.0 {
                            (g + c, l)
                        } else {
                            (g, l + c.abs())
                        }
                    });
                    self.avg_gain = Some(gains / self.lookback as f64);
                    self.avg_loss = Some(losses / self.lookback as f64);
                    self.changes.clear();
                }
            } else {
                let gain = if change > 0.0 { change } else { 0.0 };
                let loss = if change < 0.0 { change.abs() } else { 0.0 };

                let n = self.lookback as f64;
                self.avg_gain = Some((self.avg_gain.unwrap() * (n - 1.0) + gain) / n);
                self.avg_loss = Some((self.avg_loss.unwrap() * (n - 1.0) + loss) / n);
            }
        }

        self.prev_price = Some(price);
    }

    pub fn value(&self) -> Option<f64> {
        match (self.avg_gain, self.avg_loss) {
            (Some(avg_gain), Some(avg_loss)) => {
                if avg_loss == 0.0 {
                    Some(100.0)
                } else {
                    let rs = avg_gain / avg_loss;
                    Some(100.0 - (100.0 / (1.0 + rs)))
                }
            }
            _ => None,
        }
    }
}

#[derive(Debug, Clone)]
pub struct StochasticOscillator {
    values: VecDeque<f64>,
}

impl StochasticOscillator {
    pub fn new() -> Self {
        Self {
            values: VecDeque::new(),
        }
    }

    pub fn update(&mut self, price: f64) {
        self.values.push_back(price);
        if self.values.len() > 14 {
            self.values.pop_front();
        }
    }

    pub fn value(&self) -> Option<f64> {
        if self.values.len() == 14 {
            let current = self.values.back().unwrap(); // TODO: handle unwrap.
            let lowest_in_range = self.values.iter().copied().reduce(f64::min).unwrap();
            let highest_in_range = self.values.iter().copied().reduce(f64::max).unwrap();

            Some(((current - lowest_in_range) / (highest_in_range - lowest_in_range)) * 100.)
        } else {
            None
        }
    }
}

impl Default for StochasticOscillator {
    fn default() -> Self {
        Self::new()
    }
}

/// Tracks absolute change in price over a lookback period
#[derive(Debug, Clone)]
pub struct Change {
    lookback: usize,
    values: VecDeque<f64>,
}

impl Change {
    pub fn new(lookback: usize) -> Self {
        Self {
            lookback,
            values: VecDeque::new(),
        }
    }

    pub fn update(&mut self, price: f64) {
        self.values.push_back(price);
        if self.values.len() > self.lookback + 1 {
            self.values.pop_front();
        }
    }

    pub fn value(&self) -> Option<f64> {
        if self.values.len() == self.lookback + 1 {
            let current = self.values.back()?;
            let past = self.values.front()?;
            Some(current - past)
        } else {
            None
        }
    }
}

/// Tracks percentage change in price over a lookback period
#[derive(Debug, Clone)]
pub struct ChangePct {
    lookback: usize,
    values: VecDeque<f64>,
}

impl ChangePct {
    pub fn new(lookback: usize) -> Self {
        Self {
            lookback,
            values: VecDeque::new(),
        }
    }

    pub fn update(&mut self, price: f64) {
        self.values.push_back(price);
        if self.values.len() > self.lookback + 1 {
            self.values.pop_front();
        }
    }

    pub fn value(&self) -> Option<f64> {
        if self.values.len() == self.lookback + 1 {
            let current = self.values.back()?;
            let past = self.values.front()?;
            if *past == 0.0 {
                return None;
            }
            Some((current - past) / past.abs() * 100.0)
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
    rsis: HashMap<IndicatorId, Rsi>,
    stochastic_oscillators: HashMap<IndicatorId, StochasticOscillator>,
    changes: HashMap<IndicatorId, Change>,
    change_pcts: HashMap<IndicatorId, ChangePct>,
}

impl IndicatorStore {
    pub fn from_pool(pool: &ExprPool) -> Self {
        let mut smas = HashMap::new();
        let mut emas = HashMap::new();
        let mut vwmas = HashMap::new();
        let mut rsis = HashMap::new();
        let mut stochastic_oscillators = HashMap::new();
        let mut changes = HashMap::new();
        let mut change_pcts = HashMap::new();

        let ensure_source = |source: &ChangeSource,
                             smas: &mut HashMap<IndicatorId, Sma>,
                             emas: &mut HashMap<IndicatorId, Ema>,
                             vwmas: &mut HashMap<IndicatorId, Vwma>,
                             rsis: &mut HashMap<IndicatorId, Rsi>| {
            match source {
                ChangeSource::Price => {}
                ChangeSource::SMA { window } => {
                    let id = IndicatorId::SMA { window: *window };
                    smas.entry(id).or_insert_with(|| Sma::new(*window));
                }
                ChangeSource::EMA { window } => {
                    let id = IndicatorId::EMA { window: *window };
                    emas.entry(id).or_insert_with(|| Ema::new(*window));
                }
                ChangeSource::VWMA { window } => {
                    let id = IndicatorId::VWMA { window: *window };
                    vwmas.entry(id).or_insert_with(|| Vwma::new(*window));
                }
                ChangeSource::RSI { lookback } => {
                    let id = IndicatorId::RSI {
                        lookback: *lookback,
                    };
                    rsis.entry(id).or_insert_with(|| Rsi::new(*lookback));
                }
            }
        };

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
                    IndicatorId::RSI { lookback } => {
                        rsis.entry(id.clone())
                            .or_insert_with(|| Rsi::new(*lookback));
                    }
                    IndicatorId::StochasticOscillator => {
                        stochastic_oscillators
                            .entry(id.clone())
                            .or_insert_with(StochasticOscillator::new);
                    }
                    IndicatorId::Change { source, lookback } => {
                        ensure_source(source, &mut smas, &mut emas, &mut vwmas, &mut rsis);
                        changes
                            .entry(id.clone())
                            .or_insert_with(|| Change::new(*lookback));
                    }
                    IndicatorId::ChangePct { source, lookback } => {
                        ensure_source(source, &mut smas, &mut emas, &mut vwmas, &mut rsis);
                        change_pcts
                            .entry(id.clone())
                            .or_insert_with(|| ChangePct::new(*lookback));
                    }
                };
            }
        }

        Self {
            smas,
            emas,
            vwmas,
            rsis,
            stochastic_oscillators,
            changes,
            change_pcts,
        }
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
        for rsi in self.rsis.values_mut() {
            rsi.update(price);
        }
        for stochastic_oscillator in self.stochastic_oscillators.values_mut() {
            stochastic_oscillator.update(price);
        }

        let change_updates: Vec<_> = self
            .changes
            .keys()
            .filter_map(|id| {
                if let IndicatorId::Change { source, .. } = id {
                    Some((id.clone(), self.get_source_value(source, price)))
                } else {
                    None
                }
            })
            .collect();

        for (id, source_value) in change_updates {
            if let Some(v) = source_value
                && let Some(change) = self.changes.get_mut(&id)
            {
                change.update(v);
            }
        }

        let change_pct_updates: Vec<_> = self
            .change_pcts
            .keys()
            .filter_map(|id| {
                if let IndicatorId::ChangePct { source, .. } = id {
                    Some((id.clone(), self.get_source_value(source, price)))
                } else {
                    None
                }
            })
            .collect();

        for (id, source_value) in change_pct_updates {
            if let Some(v) = source_value
                && let Some(change_pct) = self.change_pcts.get_mut(&id)
            {
                change_pct.update(v);
            }
        }
    }

    fn get_source_value(&self, source: &ChangeSource, price: f64) -> Option<f64> {
        match source {
            ChangeSource::Price => Some(price),
            ChangeSource::SMA { window } => {
                let id = IndicatorId::SMA { window: *window };
                self.smas.get(&id).and_then(|s| s.value())
            }
            ChangeSource::EMA { window } => {
                let id = IndicatorId::EMA { window: *window };
                self.emas.get(&id).and_then(|s| s.value())
            }
            ChangeSource::VWMA { window } => {
                let id = IndicatorId::VWMA { window: *window };
                self.vwmas.get(&id).and_then(|s| s.value())
            }
            ChangeSource::RSI { lookback } => {
                let id = IndicatorId::RSI {
                    lookback: *lookback,
                };
                self.rsis.get(&id).and_then(|s| s.value())
            }
        }
    }

    pub fn value(&self, id: &IndicatorId) -> Option<f64> {
        match id {
            IndicatorId::SMA { .. } => self.smas.get(id).and_then(|s| s.value()),
            IndicatorId::EMA { .. } => self.emas.get(id).and_then(|s| s.value()),
            IndicatorId::VWMA { .. } => self.vwmas.get(id).and_then(|s| s.value()),
            IndicatorId::RSI { .. } => self.rsis.get(id).and_then(|s| s.value()),
            IndicatorId::StochasticOscillator => {
                self.stochastic_oscillators.get(id).and_then(|s| s.value())
            }
            IndicatorId::Change { .. } => self.changes.get(id).and_then(|s| s.value()),
            IndicatorId::ChangePct { .. } => self.change_pcts.get(id).and_then(|s| s.value()),
        }
    }
}
