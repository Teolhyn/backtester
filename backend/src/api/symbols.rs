use crate::api::types::{ApiError, ApiResponse};
use crate::api::util::get_available_symbols;
use axum::{Router, extract::State, routing::get};
use deadpool_diesel::postgres::Pool;

async fn get_symbols(State(pool): State<Pool>) -> Result<ApiResponse<Vec<String>>, ApiError> {
    let symbols = get_available_symbols(&pool)
        .await
        .map_err(|_e| ApiError::InternalServerError)?;
    Ok(ApiResponse::JsonData(symbols))
}

pub fn symbols_router() -> Router<Pool> {
    Router::new().route("/symbols", get(get_symbols))
}
