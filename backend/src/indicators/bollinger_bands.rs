use std::collections::VecDeque;

#[derive(Debug, Clone)]
pub struct BollingerBands {
    period: usize,
    std_dev_multiplier: f64,
    prices: VecDeque<f64>,
    sum: f64,
}

impl BollingerBands {
    pub fn new(period: usize, std_dev_multiplier: f64) -> Self {
        Self {
            period,
            std_dev_multiplier,
            prices: VecDeque::with_capacity(period),
            sum: 0.0,
        }
    }

    pub fn update(&mut self, close: f64) {
        self.prices.push_back(close);
        self.sum += close;

        if self.prices.len() > self.period {
            if let Some(old) = self.prices.pop_front() {
                self.sum -= old;
            }
        }
    }

    fn sma(&self) -> Option<f64> {
        if self.prices.len() == self.period {
            Some(self.sum / self.period as f64)
        } else {
            None
        }
    }

    fn std_dev(&self) -> Option<f64> {
        let mean = self.sma()?;
        let variance: f64 = self
            .prices
            .iter()
            .map(|p| (p - mean).powi(2))
            .sum::<f64>()
            / self.period as f64;
        Some(variance.sqrt())
    }

    pub fn upper_band(&self) -> Option<f64> {
        let sma = self.sma()?;
        let std_dev = self.std_dev()?;
        Some(sma + self.std_dev_multiplier * std_dev)
    }

    pub fn lower_band(&self) -> Option<f64> {
        let sma = self.sma()?;
        let std_dev = self.std_dev()?;
        Some(sma - self.std_dev_multiplier * std_dev)
    }

    pub fn middle_band(&self) -> Option<f64> {
        self.sma()
    }
}
