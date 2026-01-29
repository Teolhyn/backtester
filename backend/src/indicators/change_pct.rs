use std::collections::VecDeque;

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
