use crate::api::types::{ApiError, ApiResponse, ResolutionsQuery};
use crate::api::util::get_available_resolutions;
use axum::{
    Router,
    extract::{Query, State},
    routing::get,
};
use deadpool_diesel::postgres::Pool;

async fn get_resolutions(
    State(pool): State<Pool>,
    Query(params): Query<ResolutionsQuery>,
) -> Result<ApiResponse<Vec<String>>, ApiError> {
    let resolutions = get_available_resolutions(&pool, &params.symbol)
        .await
        .map_err(|_e| ApiError::InternalServerError)?;
    Ok(ApiResponse::JsonData(resolutions))
}

pub fn resolutions_router() -> Router<Pool> {
    Router::new().route("/resolutions", get(get_resolutions))
}
