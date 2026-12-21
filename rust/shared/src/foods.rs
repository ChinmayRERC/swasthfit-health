//! A small built-in food table (approximate values per serving) used by
//! `/api/food-search`. Extend it or swap in a real database later.

use crate::FoodItem;

macro_rules! f {
    ($n:expr, $s:expr, $k:expr, $p:expr, $c:expr, $f:expr, $fi:expr) => {
        FoodItem { name: $n, serving: $s, calories: $k, protein: $p, carbs: $c, fat: $f, fiber: $fi }
    };
}

pub static FOODS: &[FoodItem] = &[
    f!("Idli", "2 pieces", 120.0, 4.0, 24.0, 0.5, 1.2),
    f!("Masala dosa", "1 dosa", 380.0, 7.0, 52.0, 16.0, 3.5),
    f!("Plain dosa", "1 dosa", 170.0, 4.0, 28.0, 4.5, 1.0),
    f!("Sambar", "1 bowl", 140.0, 6.5, 20.0, 4.0, 4.5),
    f!("Coconut chutney", "2 tbsp", 70.0, 1.0, 3.0, 6.0, 1.5),
    f!("Upma", "1 bowl", 250.0, 6.0, 38.0, 8.0, 3.0),
    f!("Poha", "1 bowl", 270.0, 5.0, 45.0, 8.0, 2.5),
    f!("Chapati", "1 medium", 110.0, 3.5, 18.0, 3.0, 2.5),
    f!("Paratha (plain)", "1 piece", 210.0, 4.5, 28.0, 9.0, 3.0),
    f!("Steamed rice", "1 cup", 205.0, 4.3, 45.0, 0.4, 0.6),
    f!("Brown rice", "1 cup", 215.0, 5.0, 45.0, 1.8, 3.5),
    f!("Dal tadka", "1 bowl", 190.0, 9.0, 24.0, 6.0, 5.0),
    f!("Rajma", "1 bowl", 240.0, 12.0, 34.0, 6.0, 9.0),
    f!("Chole", "1 bowl", 270.0, 11.0, 36.0, 9.0, 9.5),
    f!("Paneer butter masala", "1 bowl", 400.0, 15.0, 14.0, 32.0, 2.0),
    f!("Palak paneer", "1 bowl", 290.0, 14.0, 10.0, 22.0, 3.5),
    f!("Chicken curry", "1 bowl", 300.0, 26.0, 8.0, 18.0, 1.5),
    f!("Chicken biryani", "1 plate", 500.0, 24.0, 60.0, 18.0, 2.5),
    f!("Veg biryani", "1 plate", 420.0, 9.0, 66.0, 13.0, 4.0),
    f!("Curd (plain)", "1 cup", 150.0, 8.5, 11.0, 8.0, 0.0),
    f!("Buttermilk", "1 glass", 40.0, 3.0, 5.0, 1.0, 0.0),
    f!("Boiled egg", "1 large", 78.0, 6.3, 0.6, 5.3, 0.0),
    f!("Omelette (2 eggs)", "1 omelette", 190.0, 13.0, 2.0, 14.0, 0.3),
    f!("Grilled chicken breast", "100 g", 165.0, 31.0, 0.0, 3.6, 0.0),
    f!("Fish curry", "1 bowl", 250.0, 22.0, 7.0, 15.0, 1.0),
    f!("Banana", "1 medium", 105.0, 1.3, 27.0, 0.4, 3.1),
    f!("Apple", "1 medium", 95.0, 0.5, 25.0, 0.3, 4.4),
    f!("Mango", "1 cup", 100.0, 1.4, 25.0, 0.6, 2.6),
    f!("Oats with milk", "1 bowl", 260.0, 11.0, 40.0, 6.5, 4.5),
    f!("Peanut butter toast", "1 slice", 190.0, 7.0, 16.0, 11.0, 2.5),
    f!("Whey protein shake", "1 scoop in water", 120.0, 24.0, 3.0, 1.5, 0.0),
    f!("Masala chai", "1 cup", 90.0, 3.0, 12.0, 3.0, 0.0),
    f!("Samosa", "1 piece", 260.0, 4.0, 30.0, 14.0, 2.5),
    f!("Vada pav", "1 piece", 290.0, 6.0, 40.0, 12.0, 3.0),
    f!("Pav bhaji", "1 plate", 400.0, 9.0, 52.0, 18.0, 6.0),
    f!("Sprouts salad", "1 bowl", 150.0, 10.0, 22.0, 2.0, 6.0),
    f!("Almonds", "10 nuts", 70.0, 2.6, 2.4, 6.1, 1.5),
    f!("Greek salad", "1 bowl", 210.0, 5.0, 10.0, 17.0, 3.0),
    f!("Pasta (tomato sauce)", "1 plate", 380.0, 12.0, 70.0, 6.0, 4.5),
    f!("Pizza (margherita)", "1 slice", 250.0, 11.0, 30.0, 10.0, 2.0),
];

/// Case-insensitive substring search, at most `limit` results.
pub fn search(query: &str, limit: usize) -> Vec<&'static FoodItem> {
    let q = query.trim().to_lowercase();
    FOODS
        .iter()
        .filter(|f| q.is_empty() || f.name.to_lowercase().contains(&q))
        .take(limit)
        .collect()
}
