use axum::Router;
use axum::http::{Method, header};
use backtester::api::auth_proxy::auth_proxy_router;
use backtester::api::backtest::backtest_router;
use backtester::api::daterange::daterange_router;
use backtester::api::resolutions::resolutions_router;
use backtester::api::symbols::symbols_router;
use backtester::api::test_auth::test_auth_router;
use deadpool_diesel::postgres::{Manager, Pool, Runtime};
use dotenvy::dotenv;
use std::env;
use std::time::Duration;
use tower::ServiceBuilder;
use tower_http::cors::CorsLayer;
use tower_http::compression::CompressionLayer;
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::trace::{TraceLayer, DefaultMakeSpan, DefaultOnResponse};
use tower_http::LatencyUnit;

fn init_router(pool: Pool) -> Router {
    // CORS configuration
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

    // Build middleware stack
    let middleware = ServiceBuilder::new()
        // Request tracing - logs all requests with latency
        .layer(
            TraceLayer::new_for_http()
                .make_span_with(DefaultMakeSpan::new().level(tracing::Level::INFO))
                .on_response(
                    DefaultOnResponse::new()
                        .level(tracing::Level::INFO)
                        .latency_unit(LatencyUnit::Millis)
                )
        )
        // Request body size limit - 10MB max (prevent DoS)
        .layer(RequestBodyLimitLayer::new(10 * 1024 * 1024)) // 10 MB
        // Response compression - gzip for large responses
        .layer(CompressionLayer::new())
        // CORS - must be last to apply to compressed responses
        .layer(cors);

    // Create the API router with Pool state
    let api_router = Router::new()
        .merge(backtest_router())
        .merge(symbols_router())
        .merge(resolutions_router())
        .merge(daterange_router())
        .with_state(pool);

    // Merge with routers that don't need Pool and apply middleware
    Router::new()
        .nest("/api/auth", auth_proxy_router())
        .merge(test_auth_router())
        .merge(api_router)
        .layer(middleware)
}

#[tokio::main]
async fn main() {
    // Initialize tracing subscriber for structured logging
    tracing_subscriber::fmt()
        .with_target(false)
        .with_level(true)
        .init();

    dotenv().ok();

    let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");

    let manager = Manager::new(database_url, Runtime::Tokio1);
    let pool = Pool::builder(manager)
        .max_size(16)
        .build()
        .expect("failed to build pool");

    let app = init_router(pool);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();

    axum::serve(listener, app).await.unwrap();
}
