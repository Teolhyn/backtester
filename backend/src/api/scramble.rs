use rand::rng;
use rand::seq::SliceRandom;

use crate::models::Price;

/// Scrambles price data by shuffling the returns between bars.
/// This preserves the overall statistical properties while making
/// the actual price movements unpredictable.
///
/// Algorithm:
/// 1. Keep first bar unchanged
/// 2. Calculate returns between consecutive bars
/// 3. Shuffle returns randomly
/// 4. Rebuild price bars with shuffled returns using scale factor for OHLC
pub fn scramble_prices(prices: &[Price]) -> Vec<Price> {
    if prices.len() < 2 {
        return prices.to_vec();
    }

    let mut scrambled = Vec::with_capacity(prices.len());

    // Keep the first bar unchanged
    scrambled.push(prices[0].clone());

    // Calculate returns between consecutive bars
    let mut returns: Vec<f64> = Vec::with_capacity(prices.len() - 1);
    for i in 1..prices.len() {
        if let (Some(prev_close), Some(curr_close)) = (prices[i - 1].close, prices[i].close) {
            let ret = (curr_close - prev_close) / prev_close;
            returns.push(ret);
        }
    }

    // Shuffle returns randomly
    let mut rng = rng();
    returns.shuffle(&mut rng);

    // Rebuild price bars with shuffled returns
    let mut current_price = prices[0].close.unwrap();
    for (i, ret) in returns.iter().enumerate() {
        let idx = i + 1;
        let new_price = current_price * (1.0 + ret);

        let mut new_bar = prices[idx].clone();
        new_bar.close = Some(new_price);

        // Scale OHLC proportionally
        if let Some(original_close) = prices[idx].close {
            let scale_factor = new_price / original_close;
            new_bar.open = prices[idx].open.map(|o| o * scale_factor);
            new_bar.high = prices[idx].high.map(|h| h * scale_factor);
            new_bar.low = prices[idx].low.map(|l| l * scale_factor);
        }

        scrambled.push(new_bar);
        current_price = new_price;
    }

    scrambled
}
