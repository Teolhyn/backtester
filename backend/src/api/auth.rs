use axum::{
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct User {
    pub id: String,
    pub email: String,
    pub name: String,
    #[serde(rename = "subscriptionTier")]
    pub subscription_tier: String,
}

#[derive(Debug, Deserialize)]
pub struct SessionData {
    pub user: User,
}

/// Get the authenticated user from the session cookie
pub async fn get_user_from_session(headers: &HeaderMap) -> Result<User, AuthError> {
    let cookie_header = headers
        .get("cookie")
        .and_then(|v| v.to_str().ok())
        .ok_or(AuthError::Unauthorized)?;

    let client = reqwest::Client::new();
    let response = client
        .get("http://localhost:3001/api/auth/get-session")
        .header("cookie", cookie_header)
        .send()
        .await
        .map_err(|e| {
            log::error!("Failed to validate session with auth backend: {:?}", e);
            AuthError::Unauthorized
        })?;

    if !response.status().is_success() {
        log::warn!("Auth backend returned status: {}", response.status());
        return Err(AuthError::Unauthorized);
    }

    let session: SessionData = response.json().await.map_err(|e| {
        log::error!("Failed to parse session response: {:?}", e);
        AuthError::Unauthorized
    })?;

    Ok(session.user)
}

/// Require user to have Pro subscription
pub async fn require_pro_subscription(headers: &HeaderMap) -> Result<User, AuthError> {
    let user = get_user_from_session(headers).await?;

    if user.subscription_tier != "pro" {
        return Err(AuthError::RequiresPro);
    }

    Ok(user)
}

#[derive(Debug)]
pub enum AuthError {
    Unauthorized,
    RequiresPro,
}

impl IntoResponse for AuthError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            AuthError::Unauthorized => (StatusCode::UNAUTHORIZED, "Unauthorized"),
            AuthError::RequiresPro => (
                StatusCode::PAYMENT_REQUIRED,
                "Pro subscription required for this feature",
            ),
        };

        (status, message).into_response()
    }
}
