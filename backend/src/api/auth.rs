use axum::{
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use deadpool_diesel::postgres::Pool;
use diesel::prelude::*;
use serde::Deserialize;

use crate::schema::users;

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

#[derive(Queryable, Selectable)]
#[diesel(table_name = users)]
struct DbUser {
    id: String,
    subscription_tier: String,
}

/// Get subscription tier directly from the database for security
pub async fn get_subscription_tier_from_db(
    pool: &Pool,
    user_id: &str,
) -> Result<String, AuthError> {
    let conn = pool.get().await.map_err(|e| {
        log::error!("Failed to get database connection: {:?}", e);
        AuthError::Unauthorized
    })?;

    let user_id = user_id.to_string();
    let result = conn
        .interact(move |conn| {
            users::table
                .filter(users::id.eq(&user_id))
                .select(DbUser::as_select())
                .first(conn)
        })
        .await
        .map_err(|e| {
            log::error!("Database interaction error: {:?}", e);
            AuthError::Unauthorized
        })?
        .map_err(|e| {
            log::error!("User not found in database: {:?}", e);
            AuthError::Unauthorized
        })?;

    Ok(result.subscription_tier)
}

/// Check if user is on free tier by verifying against the database
/// Returns true (free/scrambled) if auth fails or user is on free tier
pub async fn is_free_tier(pool: &Pool, headers: &HeaderMap) -> bool {
    // Try to get user from session
    let user = match get_user_from_session(headers).await {
        Ok(u) => u,
        Err(_) => {
            log::info!("No valid session, defaulting to free tier");
            return true;
        }
    };

    // Query database for actual subscription tier (don't trust session)
    match get_subscription_tier_from_db(pool, &user.id).await {
        Ok(tier) => {
            let is_free = tier == "free";
            log::info!(
                "User {} has tier '{}' from DB, is_free={}",
                user.id,
                tier,
                is_free
            );
            is_free
        }
        Err(_) => {
            log::warn!(
                "Could not verify user {} tier from DB, defaulting to free",
                user.id
            );
            true
        }
    }
}
