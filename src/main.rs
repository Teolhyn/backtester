use atlas::api::backtest::backtest_router;
use axum::Router;

fn init_router() -> Router {
    Router::new().merge(backtest_router())
}

#[tokio::main]
async fn main() {
    let app = init_router();
    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
