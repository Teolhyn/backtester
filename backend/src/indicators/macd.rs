use crate::indicators::ema::Ema;

#[derive(Debug, Clone)]
pub struct Macd {
    fast_ema: Ema,
    slow_ema: Ema,
    signal_ema: Ema,
    macd_line: Option<f64>,
}

impl Macd {
    pub fn new(fast_period: usize, slow_period: usize, signal_period: usize) -> Self {
        Self {
            fast_ema: Ema::new(fast_period),
            slow_ema: Ema::new(slow_period),
            signal_ema: Ema::new(signal_period),
            macd_line: None,
        }
    }

    pub fn update(&mut self, close: f64) {
        self.fast_ema.update(close);
        self.slow_ema.update(close);

        // Calculate MACD line when both EMAs have values
        if let (Some(fast), Some(slow)) = (self.fast_ema.value(), self.slow_ema.value()) {
            let macd = fast - slow;
            self.macd_line = Some(macd);
            self.signal_ema.update(macd);
        }
    }

    pub fn macd_line(&self) -> Option<f64> {
        self.macd_line
    }

    pub fn signal_line(&self) -> Option<f64> {
        self.signal_ema.value()
    }

    pub fn histogram(&self) -> Option<f64> {
        match (self.macd_line, self.signal_ema.value()) {
            (Some(macd), Some(signal)) => Some(macd - signal),
            _ => None,
        }
    }
}
