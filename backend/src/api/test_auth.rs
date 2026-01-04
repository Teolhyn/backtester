use crate::api::auth::{AuthError, get_user_from_session, require_pro_subscription};
use crate::api::types::ApiResponse;
use axum::{Router, http::HeaderMap, response::IntoResponse, routing::get};
use serde::Serialize;

#[derive(Serialize)]
struct UserInfo {
    email: String,
    subscription_tier: String,
    message: String,
}

async fn check_auth(headers: HeaderMap) -> Result<impl IntoResponse, AuthError> {
    let user = get_user_from_session(&headers).await?;

    Ok(ApiResponse::JsonData(UserInfo {
        email: user.email,
        subscription_tier: user.subscription_tier.clone(),
        message: format!("Hello! You are on the {} tier", user.subscription_tier),
    }))
}

async fn check_pro(headers: HeaderMap) -> Result<impl IntoResponse, AuthError> {
    let user = require_pro_subscription(&headers).await?;

    Ok(ApiResponse::JsonData(UserInfo {
        email: user.email,
        subscription_tier: user.subscription_tier,
        message: "You have Pro access!".to_string(),
    }))
}

pub fn test_auth_router() -> Router {
    Router::new()
        .route("/test-auth", get(check_auth))
        .route("/test-pro", get(check_pro))
}
