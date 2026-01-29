use std::collections::VecDeque;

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
