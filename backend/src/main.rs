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
use tower_http::cors::CorsLayer;

fn init_router(pool: Pool) -> Router {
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

    // Create the API router with Pool state
    let api_router = Router::new()
        .merge(backtest_router())
        .merge(symbols_router())
        .merge(resolutions_router())
        .merge(daterange_router())
        .with_state(pool);

    // Merge with routers that don't need Pool
    Router::new()
        .nest("/api/auth", auth_proxy_router())
        .merge(test_auth_router())
        .merge(api_router)
        .layer(cors)
}

#[tokio::main]
async fn main() {
    env_logger::init();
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
