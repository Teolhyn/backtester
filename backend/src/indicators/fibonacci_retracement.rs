use std::collections::VecDeque;

#[derive(Debug, Clone)]
pub struct FibonacciRetracement {
    lookback: usize,
    highs: VecDeque<f64>,
    lows: VecDeque<f64>,
    swing_high: Option<f64>,
    swing_low: Option<f64>,
}

impl FibonacciRetracement {
    pub fn new(lookback: usize) -> Self {
        Self {
            lookback,
            highs: VecDeque::with_capacity(lookback),
            lows: VecDeque::with_capacity(lookback),
            swing_high: None,
            swing_low: None,
        }
    }

    pub fn update(&mut self, high: f64, low: f64) {
        self.highs.push_back(high);
        self.lows.push_back(low);

        if self.highs.len() > self.lookback {
            self.highs.pop_front();
            self.lows.pop_front();
        }

        if self.highs.len() == self.lookback {
            self.swing_high = self.highs.iter().cloned().reduce(f64::max);
            self.swing_low = self.lows.iter().cloned().reduce(f64::min);
        }
    }

    /// Calculate Fibonacci level: swing_low + (swing_high - swing_low) * ratio
    fn fib_level(&self, ratio: f64) -> Option<f64> {
        match (self.swing_high, self.swing_low) {
            (Some(high), Some(low)) => {
                let range = high - low;
                Some(low + range * ratio)
            }
            _ => None,
        }
    }

    /// 0% level (swing low)
    pub fn fib_0(&self) -> Option<f64> {
        self.swing_low
    }

    /// 23.6% retracement level
    pub fn fib_236(&self) -> Option<f64> {
        self.fib_level(0.236)
    }

    /// 38.2% retracement level
    pub fn fib_382(&self) -> Option<f64> {
        self.fib_level(0.382)
    }

    /// 50% retracement level
    pub fn fib_500(&self) -> Option<f64> {
        self.fib_level(0.5)
    }

    /// 61.8% retracement level (golden ratio)
    pub fn fib_618(&self) -> Option<f64> {
        self.fib_level(0.618)
    }

    /// 78.6% retracement level
    pub fn fib_786(&self) -> Option<f64> {
        self.fib_level(0.786)
    }

    /// 100% level (swing high)
    pub fn fib_1000(&self) -> Option<f64> {
        self.swing_high
    }
}
