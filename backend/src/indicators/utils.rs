use crate::expr::{Expr, ExprPool, Value};
use crate::indicators::{
    change::Change, change_pct::ChangePct, ema::Ema, rsi::Rsi, sma::Sma,
    stochastic_oscillator::StochasticOscillator, vwma::Vwma,
};
use std::collections::HashMap;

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
