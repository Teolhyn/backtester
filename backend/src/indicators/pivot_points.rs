#[derive(Debug, Clone)]
pub struct PivotPoints {
    // Previous period values (used for current calculations)
    prev_high: Option<f64>,
    prev_low: Option<f64>,
    prev_close: Option<f64>,
    // Current period tracking
    current_high: f64,
    current_low: f64,
    current_close: f64,
    bar_count: usize,
    bars_per_period: usize,
    // Calculated levels
    pp: Option<f64>,
    s1: Option<f64>,
    s2: Option<f64>,
    r1: Option<f64>,
    r2: Option<f64>,
}

impl PivotPoints {
    /// Create a new PivotPoints indicator
    /// bars_per_period: how many bars make up one period (e.g., for daily pivots on hourly data, use 24)
    pub fn new(bars_per_period: usize) -> Self {
        Self {
            prev_high: None,
            prev_low: None,
            prev_close: None,
            current_high: f64::NEG_INFINITY,
            current_low: f64::INFINITY,
            current_close: 0.0,
            bar_count: 0,
            bars_per_period: bars_per_period.max(1),
            pp: None,
            s1: None,
            s2: None,
            r1: None,
            r2: None,
        }
    }

    pub fn update(&mut self, high: f64, low: f64, close: f64) {
        // Track current period's high/low/close
        self.current_high = self.current_high.max(high);
        self.current_low = self.current_low.min(low);
        self.current_close = close;
        self.bar_count += 1;

        // Check if period is complete
        if self.bar_count >= self.bars_per_period {
            // Store current period as previous
            self.prev_high = Some(self.current_high);
            self.prev_low = Some(self.current_low);
            self.prev_close = Some(self.current_close);

            // Calculate pivot points
            self.calculate_pivots();

            // Reset for new period
            self.current_high = f64::NEG_INFINITY;
            self.current_low = f64::INFINITY;
            self.bar_count = 0;
        }
    }

    fn calculate_pivots(&mut self) {
        if let (Some(h), Some(l), Some(c)) = (self.prev_high, self.prev_low, self.prev_close) {
            // Standard/Classic Pivot Point formula
            let pp = (h + l + c) / 3.0;
            let range = h - l;

            self.pp = Some(pp);
            self.r1 = Some(2.0 * pp - l);
            self.s1 = Some(2.0 * pp - h);
            self.r2 = Some(pp + range);
            self.s2 = Some(pp - range);
        }
    }

    pub fn pp(&self) -> Option<f64> {
        self.pp
    }

    pub fn s1(&self) -> Option<f64> {
        self.s1
    }

    pub fn s2(&self) -> Option<f64> {
        self.s2
    }

    pub fn r1(&self) -> Option<f64> {
        self.r1
    }

    pub fn r2(&self) -> Option<f64> {
        self.r2
    }
}
