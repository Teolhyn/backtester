use std::collections::VecDeque;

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
