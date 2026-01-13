use axum::{Router, body::Body, extract::Request, http::StatusCode, response::Response};

/// Proxy all /api/auth/* requests to the auth backend
pub async fn proxy_auth(req: Request) -> Result<Response, StatusCode> {
    let path = req.uri().path().to_string();
    let query = req.uri().query().unwrap_or("");

    let full_path = format!("/api/auth{}", path);

    let target_url = if query.is_empty() {
        format!("http://localhost:3001{}", full_path)
    } else {
        format!("http://localhost:3001{}?{}", full_path, query)
    };

    let method = req.method().clone();
    let headers = req.headers().clone();

    // Limit body to 1MB for auth requests (should be small - just credentials/tokens)
    const MAX_AUTH_BODY_SIZE: usize = 1024 * 1024; // 1 MB
    let body = axum::body::to_bytes(req.into_body(), MAX_AUTH_BODY_SIZE)
        .await
        .map_err(|e| {
            log::error!("Failed to read request body: {:?}", e);
            StatusCode::PAYLOAD_TOO_LARGE
        })?;

    let client = reqwest::Client::new();
    let mut proxy_req = client.request(method, &target_url).body(body.to_vec());

    for (key, value) in headers.iter() {
        if let Ok(value_str) = value.to_str() {
            proxy_req = proxy_req.header(key.as_str(), value_str);
        }
    }

    let response = proxy_req.send().await.map_err(|e| {
        log::error!("Failed to forward request to auth backend: {:?}", e);
        StatusCode::BAD_GATEWAY
    })?;

    let status = response.status();
    let resp_headers = response.headers().clone();
    let body = response.bytes().await.map_err(|e| {
        log::error!("Failed to read auth backend response: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    let mut resp = Response::builder().status(status);

    for (key, value) in resp_headers.iter() {
        let key_str = key.as_str();
        if key_str.starts_with("access-control-") {
            continue;
        }
        if matches!(key_str, "connection" | "transfer-encoding" | "upgrade") {
            continue;
        }
        resp = resp.header(key_str, value.as_bytes());
    }

    let final_resp = resp.body(Body::from(body)).map_err(|e| {
        log::error!("Failed to build response: {:?}", e);
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(final_resp)
}

pub fn auth_proxy_router() -> Router {
    Router::new().fallback(proxy_auth)
}
