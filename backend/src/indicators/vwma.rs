use std::{collections::VecDeque, iter::zip};

#[derive(Debug, Clone)]
pub struct Vwma {
    window: usize,
    prices: VecDeque<f64>,
    volumes: VecDeque<f64>,
}

impl Vwma {
    pub fn new(window: usize) -> Self {
        Self {
            window,
            prices: VecDeque::new(),
            volumes: VecDeque::new(),
        }
    }

    pub fn update(&mut self, price: f64, volume: f64) {
        self.prices.push_back(price);
        self.volumes.push_back(volume);

        if self.prices.len() > self.window {
            self.prices.pop_front();
            self.volumes.pop_front();
        }
    }

    pub fn value(&self) -> Option<f64> {
        if self.prices.len() == self.window {
            let weighted_sum: f64 = zip(self.prices.clone(), self.volumes.clone())
                .map(|(a, b)| a * b)
                .sum();
            Some(weighted_sum / self.volumes.iter().sum::<f64>())
        } else {
            None
        }
    }
}
