use crate::api::types::{ApiError, ApiResponse, DateRangeQuery};
use crate::api::util::get_date_range;
use axum::{Router, extract::Query, routing::get};

async fn get_date_range_endpoint(
    Query(params): Query<DateRangeQuery>,
) -> Result<ApiResponse<crate::api::util::DateRange>, ApiError> {
    match get_date_range(&params.symbol, &params.resolution) {
        Some(range) => Ok(ApiResponse::JsonData(range)),
        None => Err(ApiError::BadRequest),
    }
}

pub fn daterange_router() -> Router {
    Router::new().route("/date-range", get(get_date_range_endpoint))
}
