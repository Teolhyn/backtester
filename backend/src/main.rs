use axum::{
    Router,
    http::{Method, header},
};
use backtester::api::auth_proxy::auth_proxy_router;
use backtester::api::backtest::backtest_router;
use backtester::api::daterange::daterange_router;
use backtester::api::resolutions::resolutions_router;
use backtester::api::symbols::symbols_router;
use backtester::api::test_auth::test_auth_router;
use log::info;
use tower_http::cors::CorsLayer;

fn init_router() -> Router {
    let cors = CorsLayer::new()
        .allow_origin(
            "http://localhost:4321"
                .parse::<axum::http::HeaderValue>()
                .unwrap(),
        )
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::CONTENT_TYPE, header::COOKIE, header::AUTHORIZATION])
        .allow_credentials(true);

    Router::new()
        .nest("/api/auth", auth_proxy_router())
        .merge(backtest_router())
        .merge(symbols_router())
        .merge(resolutions_router())
        .merge(daterange_router())
        .merge(test_auth_router())
        .layer(cors)
}

#[tokio::main]
async fn main() {
    env_logger::init();

    info!("LOGGER INITIALIZED");

    let app = init_router();
    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
