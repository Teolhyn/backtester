use atlas::api::backtest::backtest_router;
use atlas::api::daterange::daterange_router;
use atlas::api::resolutions::resolutions_router;
use atlas::api::symbols::symbols_router;
use axum::Router;
use log::info;
use tower_http::cors::{Any, CorsLayer};

fn init_router() -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    Router::new()
        .merge(backtest_router())
        .merge(symbols_router())
        .merge(resolutions_router())
        .merge(daterange_router())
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
