use std::collections::VecDeque;

#[derive(Debug, Clone)]
pub struct Adx {
    period: usize,
    prev_high: Option<f64>,
    prev_low: Option<f64>,
    prev_close: Option<f64>,
    tr_sum: f64,
    plus_dm_sum: f64,
    minus_dm_sum: f64,
    tr_values: VecDeque<f64>,
    plus_dm_values: VecDeque<f64>,
    minus_dm_values: VecDeque<f64>,
    dx_values: VecDeque<f64>,
    adx: Option<f64>,
    plus_di: Option<f64>,
    minus_di: Option<f64>,
    warmup_count: usize,
}

impl Adx {
    pub fn new(period: usize) -> Self {
        Self {
            period,
            prev_high: None,
            prev_low: None,
            prev_close: None,
            tr_sum: 0.0,
            plus_dm_sum: 0.0,
            minus_dm_sum: 0.0,
            tr_values: VecDeque::with_capacity(period),
            plus_dm_values: VecDeque::with_capacity(period),
            minus_dm_values: VecDeque::with_capacity(period),
            dx_values: VecDeque::with_capacity(period),
            adx: None,
            plus_di: None,
            minus_di: None,
            warmup_count: 0,
        }
    }

    pub fn update(&mut self, high: f64, low: f64, close: f64) {
        if let (Some(prev_high), Some(prev_low), Some(prev_close)) =
            (self.prev_high, self.prev_low, self.prev_close)
        {
            // Calculate True Range
            let tr = (high - low)
                .max((high - prev_close).abs())
                .max((low - prev_close).abs());

            // Calculate Directional Movement
            let up_move = high - prev_high;
            let down_move = prev_low - low;

            let plus_dm = if up_move > down_move && up_move > 0.0 {
                up_move
            } else {
                0.0
            };
            let minus_dm = if down_move > up_move && down_move > 0.0 {
                down_move
            } else {
                0.0
            };

            self.warmup_count += 1;

            // Add to rolling sums
            self.tr_values.push_back(tr);
            self.plus_dm_values.push_back(plus_dm);
            self.minus_dm_values.push_back(minus_dm);
            self.tr_sum += tr;
            self.plus_dm_sum += plus_dm;
            self.minus_dm_sum += minus_dm;

            // Remove old values if over period
            if self.tr_values.len() > self.period {
                if let Some(old_tr) = self.tr_values.pop_front() {
                    self.tr_sum -= old_tr;
                }
                if let Some(old_plus) = self.plus_dm_values.pop_front() {
                    self.plus_dm_sum -= old_plus;
                }
                if let Some(old_minus) = self.minus_dm_values.pop_front() {
                    self.minus_dm_sum -= old_minus;
                }
            }

            // Calculate DI values when we have enough data
            if self.tr_values.len() == self.period && self.tr_sum > 0.0 {
                let plus_di = 100.0 * self.plus_dm_sum / self.tr_sum;
                let minus_di = 100.0 * self.minus_dm_sum / self.tr_sum;

                self.plus_di = Some(plus_di);
                self.minus_di = Some(minus_di);

                // Calculate DX
                let di_sum = plus_di + minus_di;
                if di_sum > 0.0 {
                    let dx = 100.0 * (plus_di - minus_di).abs() / di_sum;
                    self.dx_values.push_back(dx);

                    if self.dx_values.len() > self.period {
                        self.dx_values.pop_front();
                    }

                    // Calculate ADX
                    if self.dx_values.len() == self.period {
                        match self.adx {
                            None => {
                                // First ADX is simple average of DX
                                let sum: f64 = self.dx_values.iter().sum();
                                self.adx = Some(sum / self.period as f64);
                            }
                            Some(prev_adx) => {
                                // Subsequent ADX uses Wilder's smoothing
                                let new_adx =
                                    (prev_adx * (self.period as f64 - 1.0) + dx) / self.period as f64;
                                self.adx = Some(new_adx);
                            }
                        }
                    }
                }
            }
        }

        self.prev_high = Some(high);
        self.prev_low = Some(low);
        self.prev_close = Some(close);
    }

    pub fn adx(&self) -> Option<f64> {
        self.adx
    }

    pub fn plus_di(&self) -> Option<f64> {
        self.plus_di
    }

    pub fn minus_di(&self) -> Option<f64> {
        self.minus_di
    }
}
