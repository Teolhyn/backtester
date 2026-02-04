use crate::expr::{Expr, ExprPool, Value};
use crate::indicators::{
    adx::Adx, atr::Atr, bollinger_bands::BollingerBands, change::Change, change_pct::ChangePct,
    ema::Ema, fibonacci_retracement::FibonacciRetracement, macd::Macd, pivot_points::PivotPoints,
    rsi::Rsi, sma::Sma, stochastic_oscillator::StochasticOscillator, vwma::Vwma,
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
pub enum MacdComponent {
    Line,
    Signal,
    Histogram,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum BbComponent {
    Upper,
    Lower,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum PivotComponent {
    PP,
    S1,
    S2,
    R1,
    R2,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum FibLevel {
    Fib0,
    Fib236,
    Fib382,
    Fib500,
    Fib618,
    Fib786,
    Fib1000,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum AdxComponent {
    ADX,
    PlusDI,
    MinusDI,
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
    // New indicators
    MACD {
        fast: usize,
        slow: usize,
        signal: usize,
        component: MacdComponent,
    },
    BollingerBands {
        period: usize,
        std_dev_x100: usize, // Use integer for Hash (e.g., 200 = 2.0)
        component: BbComponent,
    },
    PivotPoints {
        bars_per_period: usize,
        component: PivotComponent,
    },
    FibonacciRetracement {
        lookback: usize,
        level: FibLevel,
    },
    ATR {
        period: usize,
    },
    ADX {
        period: usize,
        component: AdxComponent,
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
    // New indicator stores
    macds: HashMap<(usize, usize, usize), Macd>,
    bollinger_bands: HashMap<(usize, usize), BollingerBands>,
    pivot_points: HashMap<usize, PivotPoints>,
    fibonacci_retracements: HashMap<usize, FibonacciRetracement>,
    atrs: HashMap<usize, Atr>,
    adxs: HashMap<usize, Adx>,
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
        let mut macds = HashMap::new();
        let mut bollinger_bands = HashMap::new();
        let mut pivot_points = HashMap::new();
        let mut fibonacci_retracements = HashMap::new();
        let mut atrs = HashMap::new();
        let mut adxs = HashMap::new();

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
                    IndicatorId::MACD {
                        fast,
                        slow,
                        signal,
                        ..
                    } => {
                        macds
                            .entry((*fast, *slow, *signal))
                            .or_insert_with(|| Macd::new(*fast, *slow, *signal));
                    }
                    IndicatorId::BollingerBands {
                        period,
                        std_dev_x100,
                        ..
                    } => {
                        bollinger_bands
                            .entry((*period, *std_dev_x100))
                            .or_insert_with(|| {
                                BollingerBands::new(*period, *std_dev_x100 as f64 / 100.0)
                            });
                    }
                    IndicatorId::PivotPoints {
                        bars_per_period, ..
                    } => {
                        pivot_points
                            .entry(*bars_per_period)
                            .or_insert_with(|| PivotPoints::new(*bars_per_period));
                    }
                    IndicatorId::FibonacciRetracement { lookback, .. } => {
                        fibonacci_retracements
                            .entry(*lookback)
                            .or_insert_with(|| FibonacciRetracement::new(*lookback));
                    }
                    IndicatorId::ATR { period } => {
                        atrs.entry(*period).or_insert_with(|| Atr::new(*period));
                    }
                    IndicatorId::ADX { period, .. } => {
                        adxs.entry(*period).or_insert_with(|| Adx::new(*period));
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
            macds,
            bollinger_bands,
            pivot_points,
            fibonacci_retracements,
            atrs,
            adxs,
        }
    }

    pub fn update(&mut self, open: f64, high: f64, low: f64, close: f64, volume: i64) {
        // Update close-only indicators
        for sma in self.smas.values_mut() {
            sma.update(close);
        }
        for ema in self.emas.values_mut() {
            ema.update(close);
        }
        for vwma in self.vwmas.values_mut() {
            vwma.update(close, volume as f64);
        }
        for rsi in self.rsis.values_mut() {
            rsi.update(close);
        }
        for stochastic_oscillator in self.stochastic_oscillators.values_mut() {
            stochastic_oscillator.update(close);
        }

        // Update OHLC indicators
        for macd in self.macds.values_mut() {
            macd.update(close);
        }
        for bb in self.bollinger_bands.values_mut() {
            bb.update(close);
        }
        for pivot in self.pivot_points.values_mut() {
            pivot.update(high, low, close);
        }
        for fib in self.fibonacci_retracements.values_mut() {
            fib.update(high, low);
        }
        for atr in self.atrs.values_mut() {
            atr.update(high, low, close);
        }
        for adx in self.adxs.values_mut() {
            adx.update(high, low, close);
        }

        let change_updates: Vec<_> = self
            .changes
            .keys()
            .filter_map(|id| {
                if let IndicatorId::Change { source, .. } = id {
                    Some((id.clone(), self.get_source_value(source, close)))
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
                    Some((id.clone(), self.get_source_value(source, close)))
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

    fn get_source_value(&self, source: &ChangeSource, close: f64) -> Option<f64> {
        match source {
            ChangeSource::Price => Some(close),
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
            IndicatorId::MACD {
                fast,
                slow,
                signal,
                component,
            } => {
                let macd = self.macds.get(&(*fast, *slow, *signal))?;
                match component {
                    MacdComponent::Line => macd.macd_line(),
                    MacdComponent::Signal => macd.signal_line(),
                    MacdComponent::Histogram => macd.histogram(),
                }
            }
            IndicatorId::BollingerBands {
                period,
                std_dev_x100,
                component,
            } => {
                let bb = self.bollinger_bands.get(&(*period, *std_dev_x100))?;
                match component {
                    BbComponent::Upper => bb.upper_band(),
                    BbComponent::Lower => bb.lower_band(),
                }
            }
            IndicatorId::PivotPoints {
                bars_per_period,
                component,
            } => {
                let pivot = self.pivot_points.get(bars_per_period)?;
                match component {
                    PivotComponent::PP => pivot.pp(),
                    PivotComponent::S1 => pivot.s1(),
                    PivotComponent::S2 => pivot.s2(),
                    PivotComponent::R1 => pivot.r1(),
                    PivotComponent::R2 => pivot.r2(),
                }
            }
            IndicatorId::FibonacciRetracement { lookback, level } => {
                let fib = self.fibonacci_retracements.get(lookback)?;
                match level {
                    FibLevel::Fib0 => fib.fib_0(),
                    FibLevel::Fib236 => fib.fib_236(),
                    FibLevel::Fib382 => fib.fib_382(),
                    FibLevel::Fib500 => fib.fib_500(),
                    FibLevel::Fib618 => fib.fib_618(),
                    FibLevel::Fib786 => fib.fib_786(),
                    FibLevel::Fib1000 => fib.fib_1000(),
                }
            }
            IndicatorId::ATR { period } => self.atrs.get(period).and_then(|a| a.value()),
            IndicatorId::ADX { period, component } => {
                let adx = self.adxs.get(period)?;
                match component {
                    AdxComponent::ADX => adx.adx(),
                    AdxComponent::PlusDI => adx.plus_di(),
                    AdxComponent::MinusDI => adx.minus_di(),
                }
            }
        }
    }
}
