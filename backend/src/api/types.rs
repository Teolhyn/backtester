use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};

pub enum ApiResponse<T>
where
    T: Serialize,
{
    OK,
    Created,
    JsonData(T),
}

#[derive(Debug)]
pub enum ApiError {
    BadRequest,
    Forbidden,
    Unauthorized,
    InternalServerError,
}

impl<T> IntoResponse for ApiResponse<T>
where
    T: Serialize,
{
    fn into_response(self) -> Response {
        match self {
            Self::OK => (StatusCode::OK).into_response(),
            Self::Created => (StatusCode::CREATED).into_response(),
            Self::JsonData(data) => (StatusCode::OK, Json(data)).into_response(),
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        match self {
            ApiError::BadRequest => StatusCode::BAD_REQUEST.into_response(),
            ApiError::Unauthorized => StatusCode::UNAUTHORIZED.into_response(),
            ApiError::Forbidden => StatusCode::FORBIDDEN.into_response(),
            ApiError::InternalServerError => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct ResolutionsQuery {
    pub symbol: String,
}

#[derive(Debug, Deserialize)]
pub struct DateRangeQuery {
    pub symbol: String,
    pub resolution: String,
}
