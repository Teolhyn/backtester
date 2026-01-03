use crate::api::types::{ApiError, ApiResponse, ResolutionsQuery};
use crate::api::util::get_available_resolutions;
use axum::{Router, extract::Query, routing::get};

async fn get_resolutions(
    Query(params): Query<ResolutionsQuery>,
) -> Result<ApiResponse<Vec<String>>, ApiError> {
    let resolutions = get_available_resolutions(&params.symbol);
    Ok(ApiResponse::JsonData(resolutions))
}

pub fn resolutions_router() -> Router {
    Router::new().route("/resolutions", get(get_resolutions))
}
