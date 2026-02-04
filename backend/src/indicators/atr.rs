use std::collections::VecDeque;

#[derive(Debug, Clone)]
pub struct Atr {
    period: usize,
    prev_close: Option<f64>,
    tr_values: VecDeque<f64>,
    atr: Option<f64>,
}

impl Atr {
    pub fn new(period: usize) -> Self {
        Self {
            period,
            prev_close: None,
            tr_values: VecDeque::with_capacity(period),
            atr: None,
        }
    }

    /// Calculate True Range: max(high-low, |high-prev_close|, |low-prev_close|)
    fn true_range(&self, high: f64, low: f64, close: f64) -> f64 {
        match self.prev_close {
            Some(prev_close) => {
                let hl = high - low;
                let hpc = (high - prev_close).abs();
                let lpc = (low - prev_close).abs();
                hl.max(hpc).max(lpc)
            }
            None => high - low,
        }
    }

    pub fn update(&mut self, high: f64, low: f64, close: f64) {
        let tr = self.true_range(high, low, close);

        self.tr_values.push_back(tr);
        if self.tr_values.len() > self.period {
            self.tr_values.pop_front();
        }

        if self.tr_values.len() == self.period {
            // Use Wilder's smoothing (exponential moving average)
            match self.atr {
                None => {
                    // First ATR is simple average
                    let sum: f64 = self.tr_values.iter().sum();
                    self.atr = Some(sum / self.period as f64);
                }
                Some(prev_atr) => {
                    // Subsequent ATR uses Wilder's smoothing
                    let new_atr = (prev_atr * (self.period as f64 - 1.0) + tr) / self.period as f64;
                    self.atr = Some(new_atr);
                }
            }
        }

        self.prev_close = Some(close);
    }

    pub fn value(&self) -> Option<f64> {
        self.atr
    }
}
