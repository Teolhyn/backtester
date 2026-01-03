use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::get_available_symbols;
use axum::{Router, routing::get};

async fn get_symbols() -> Result<ApiResponse<Vec<String>>, ApiError> {
    let symbols = get_available_symbols();
    Ok(ApiResponse::JsonData(symbols))
}

pub fn symbols_router() -> Router {
    Router::new().route("/symbols", get(get_symbols))
}
