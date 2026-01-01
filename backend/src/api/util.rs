use diesel::prelude::*;
use dotenvy::dotenv;
use std::env;

use crate::models::Price;

pub fn establish_connection() -> PgConnection {
    dotenv().ok();

    let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    PgConnection::establish(&database_url)
        .unwrap_or_else(|_| panic!("Error connecting to {}", database_url))
}

pub fn get_prices() -> Vec<Price> {
    use crate::schema::prices::dsl::*;

    let mut db = establish_connection();

    prices.load::<Price>(&mut db).expect("Error loading prices")
}
