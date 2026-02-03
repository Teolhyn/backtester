use std::collections::VecDeque;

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
