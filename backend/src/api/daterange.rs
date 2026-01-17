use crate::api::types::{ApiError, ApiResponse, DateRangeQuery};
use crate::api::util::get_date_range;
use axum::{
    Router,
    extract::{Query, State},
    routing::get,
};
use deadpool_diesel::postgres::Pool;

async fn get_date_range_endpoint(
    State(pool): State<Pool>,
    Query(params): Query<DateRangeQuery>,
) -> Result<ApiResponse<crate::api::util::DateRange>, ApiError> {
    let range = get_date_range(&pool, &params.symbol, &params.resolution)
        .await
        .map_err(|_e| ApiError::InternalServerError)?;

    match range {
        Some(range) => Ok(ApiResponse::JsonData(range)),
        None => Err(ApiError::BadRequest),
    }
}

pub fn daterange_router() -> Router<Pool> {
    Router::new().route("/date-range", get(get_date_range_endpoint))
}
